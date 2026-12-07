"""Importa, localmente, pedra ou areia de 32 px do Asset Studio."""
import argparse
import base64
import hashlib
import io
import json
import os
import re
import runpy
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ART = Path("assets-src/orvalis-voxel/assets32")
MANIFEST = ART / "tiles.json"
ORDER = Path("src/titan/tiles.json")
FALLBACK = Path("assets-src/orvalis-voxel/krita-pixelart-16px/tiles.json")
TARGETS = {"orvalis/pedra-topo": "pedra-topo", "orvalis/areia": "areia"}


def digest(value):
    return hashlib.sha256(value).hexdigest()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def unique_dict(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, f"Chave duplicada: {key}")
        result[key] = value
    return result


def read_json(raw):
    return json.loads(raw, object_pairs_hook=unique_dict)


def parse_package(path):
    with path.open("rb") as stream:
        raw = stream.read(16385)
    require(len(raw) <= 16384, "Pacote acima do limite de 16 KiB")
    data = read_json(raw)
    require(isinstance(data, dict) and set(data) ==
            {"format", "version", "target", "revision", "png", "sha256"},
            "Pacote inválido")
    require(data["format"] == "orvalis-game-texture" and type(data["version"]) is int
            and data["version"] == 1 and isinstance(data["target"], str) and data["target"] in TARGETS,
            "Somente o piloto v1 nos alvos pedra-topo ou areia é aceito")
    rev = data["revision"]
    require(isinstance(rev, dict) and set(rev) == {"id", "digest"} and
            isinstance(rev["id"], str) and re.fullmatch(r"[a-zA-Z0-9-]{1,80}", rev["id"]) and
            isinstance(rev["digest"], str) and re.fullmatch(r"[a-f0-9]{64}", rev["digest"]),
            "Referência de revisão inválida")
    require(isinstance(data["png"], str), "PNG ausente")
    png = base64.b64decode(data["png"], validate=True)
    require(digest(png) == data["sha256"], "SHA-256 do PNG divergente")
    with Image.open(io.BytesIO(png)) as image:
        require(image.format == "PNG" and image.size == (32, 32)
                and image.n_frames == 1, "Esperado PNG estático de 32 × 32")
        image.verify()
    with Image.open(io.BytesIO(png)) as image:
        pixels = image.convert("RGBA")
    require(pixels.getchannel("A").getextrema() == (255, 255), "Face deve ser opaca")
    return data, png, pixels


def prepared_state(data, prefer_32):
    target = data["target"]
    key = TARGETS[target]
    baseline = {str(p): p.read_bytes() for p in (MANIFEST, ORDER, FALLBACK)}
    config, m32 = read_json(baseline[str(ORDER)]), read_json(baseline[str(MANIFEST)])
    require(config["tiles"].count(target) == 1, "Alvo ausente ou duplicado no atlas")
    fallback = read_json(baseline[str(FALLBACK)]).get(key)
    entry = m32["tiles"].get(key)
    old = entry["file"] if isinstance(entry, dict) else entry
    was_prefer_32 = isinstance(entry, dict) and entry.get("prefer32") is True
    require(isinstance(old, str) and re.fullmatch(r"[a-zA-Z0-9_-]+", old) and
            (not isinstance(entry, dict) or set(entry) <= {"file", "prefer32"}),
            "Piloto exige mapeamento preexistente sem recorte")
    require(not prefer_32 or target == "orvalis/areia", "--prefer-32 só se aplica à areia")
    shadowed = fallback is not None and not was_prefer_32
    blocked = shadowed and not (prefer_32 and target == "orvalis/areia")
    override = was_prefer_32 or (fallback is not None and prefer_32)
    name = "studio_" + key.replace("-", "_") + "_" + data["sha256"][:24]
    source, old_source = ART / f"{name}_32x32.png", ART / f"{old}_32x32.png"
    old_16 = None
    if fallback is not None:
        require(isinstance(fallback, str) and re.fullmatch(r"[a-zA-Z0-9_-]+\.png", fallback),
                "Fonte Krita inválida")
        old_16 = FALLBACK.parent / fallback
    for p in [old_source, *([old_16] if old_16 else []), Path("scripts/make-titan-atlas32.py"),
              *(Path(f"src/assets/titan-atlas-{n}px.webp") for n in (32, 16, 8))]:
        baseline[str(p)] = p.read_bytes()
    if source.exists():
        require(digest(source.read_bytes()) == data["sha256"], "Colisão no nome da fonte")
        baseline[str(source)] = source.read_bytes()
    raw = baseline[str(MANIFEST)].decode()
    match = re.search(r'"' + re.escape(key) + r'"\s*:\s*', raw)
    require(match is not None, "Alvo inválido no manifesto")
    _, length = json.JSONDecoder().raw_decode(raw[match.end():])
    replacement = {"file": name, "prefer32": True} if override else name
    next_manifest = (raw[:match.end()] + json.dumps(replacement) +
                     raw[match.end() + length:]).encode()
    m32["tiles"][key] = replacement
    require(read_json(next_manifest) == m32, "Alteração foge ao escopo do manifesto")
    previous = old_16 if shadowed else old_source
    plan = {
        "target": target, "atlasIndex": config["tiles"].index(target),
        "previousSource": str(previous), "effectiveSource": str(previous if blocked else source),
        "proposedSource": str(source), "preservedSource16": str(old_16) if old_16 else None,
        "blocked": blocked, "prefer32": override, "pngSha256": data["sha256"],
        "revision": data["revision"], "unchanged": old == name and was_prefer_32 == override,
        "files": [] if blocked else [str(source), str(MANIFEST), *[p for p in baseline if p.endswith(".webp")]],
        "observed": {p: digest(v) for p, v in baseline.items()}
    }
    return plan, baseline, source, next_manifest


def stage_atlases(directory, pixels, plan, baseline):
    gen = runpy.run_path("scripts/make-titan-atlas32.py")
    bindings = gen["build"].__globals__
    load = bindings["load"]
    target = plan["target"]
    bindings["load"] = lambda name: pixels if name == target else load(name)
    outputs = {}
    for out, tile, pad in gen["VARIANTS"]:
        staged = directory / Path(out).name
        gen["build"](str(staged), tile, pad)
        pitch, index = tile + pad * 2, plan["atlasIndex"]
        x, y = (index % gen["COLS"]) * pitch, (index // gen["COLS"]) * pitch
        with Image.open(io.BytesIO(baseline[out])) as original, Image.open(staged) as result:
            original, result = original.convert("RGBA"), result.convert("RGBA")
            require(original.size == result.size, f"Dimensões do atlas mudaram: {out}")
            expected = gen["to_tile"](pixels, target, tile)
            actual = result.crop((x + pad, y + pad, x + pad + tile, y + pad + tile))
            require(expected.tobytes() == actual.tobytes(), f"Tile não chegou ao atlas: {out}")
            # Paste only the canonical cell and its padding. Some checked-in
            # neighbors differ from a full rebuild; do not publish that drift.
            box = (x, y, x + pitch, y + pitch)
            original.paste(result.crop(box), (x, y))
            encoded = io.BytesIO()
            original.save(encoded, "WEBP", lossless=True, quality=100, method=6, exact=True)
            outputs[Path(out)] = encoded.getvalue()
            with Image.open(io.BytesIO(outputs[Path(out)])) as verified:
                require(verified.convert("RGBA").tobytes() == original.tobytes(),
                        f"Regravação com perdas recusada: {out}")
    return outputs


def equal_pixels(a, b):
    with Image.open(io.BytesIO(a)) as one, Image.open(io.BytesIO(b)) as two:
        return one.size == two.size and one.convert("RGBA").tobytes() == two.convert("RGBA").tobytes()


def apply_changes(directory, changes):
    backups = {}
    replaced = []
    try:
        for index, (path, content) in enumerate(changes.items()):
            require(path.resolve().is_relative_to(ROOT) and not path.is_symlink(),
                    f"Destino fora do checkout: {path}")
            backups[path] = path.read_bytes() if path.exists() else None
            staged = directory / f"pending-{index}"
            staged.write_bytes(content)
            os.replace(staged, path)
            replaced.append(path)
    except Exception:
        for path in reversed(replaced):
            previous = backups[path]
            if previous is None:
                path.unlink()
            else:
                restore = directory / "restore"
                restore.write_bytes(previous)
                os.replace(restore, path)
        raise


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("package", type=Path)
    cli.add_argument("--apply", metavar="PLAN_ID", help="aplicar só após revisar a prévia")
    cli.add_argument("--prefer-32", action="store_true", help="escolher explicitamente 32 px para a areia")
    args = cli.parse_args()
    data, png, pixels = parse_package(args.package.resolve())
    os.chdir(ROOT)
    plan, baseline, source, manifest = prepared_state(data, args.prefer_32)
    token = digest(json.dumps(plan, sort_keys=True).encode())
    if not args.apply:
        print(json.dumps({**plan, "planId": token}, indent=2, ensure_ascii=False))
        return
    require(not plan["blocked"], "Krita de 16 px vence; revise uma prévia com --prefer-32")
    require(args.apply == token, "Prévia mudou; gere e revise um novo plano")
    branch = subprocess.run(["git", "branch", "--show-current"], text=True,
                            check=True, capture_output=True).stdout.strip()
    require(branch and branch not in {"main", "master"}, "Use uma branch local de teste")
    with tempfile.TemporaryDirectory(prefix=".studio-texture-", dir=ROOT) as temp:
        directory = Path(temp)
        outputs = stage_atlases(directory, pixels, plan, baseline)
        for path, observed in baseline.items():
            require(Path(path).read_bytes() == observed, f"Checkout mudou durante o preparo: {path}")
        if plan["unchanged"]:
            require(all(equal_pixels(Path(p).read_bytes(), v) for p, v in outputs.items()),
                    "Fonte já registrada, mas atlas divergente")
            print("Sem alterações: o mesmo pacote já foi aplicado.")
            return
        changes = {source: png, MANIFEST: manifest, **outputs}
        apply_changes(directory, {p: v for p, v in changes.items()
                                 if not p.exists() or p.read_bytes() != v})
    print(f"Aplicado localmente: {plan['target']} na célula {plan['atlasIndex']}. Revise git diff.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, KeyError, TypeError, AssertionError, subprocess.CalledProcessError) as error:
        raise SystemExit(f"Importação recusada: {error}") from None
