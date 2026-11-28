"""Baú de Carvalho do Orvalis (ADR 0158): atlas do modelo a partir da arte de 32 px do Drive.

Entradas : assets-src/orvalis-voxel/bau/orvalis_bau_madeira_{fechado_frente,topo}_32x32_v02.png (a versão 02 do pacote assets32 do Drive: a frente e o topo ocupam o tile inteiro)
           (`aberto_frente` e `icone` também estão na pasta: o ícone vai ao atlas de itens por `make-titan-arte32.py`; a frente aberta ainda não tem uso)
Saída    : src/assets/orvalis-bau.webp (64 × 32: tile 0 = frente fechada, tile 1 = tampa/lados/fundo, ambos de 32 × 32; v = 0 no alto)
A frente é um quadrado cheio (borda escura de 2 px): o corpo usa as linhas de baixo e a tampa as de cima (`render/bauOrvalisModel.ts`, divisão na linha 14,5).
"""
from PIL import Image

D = 'assets-src/orvalis-voxel/bau/'
front = Image.open(D + 'orvalis_bau_madeira_fechado_frente_32x32_v02.png').convert('RGBA')
top = Image.open(D + 'orvalis_bau_madeira_topo_32x32_v02.png').convert('RGBA')
assert front.size == (32, 32) and top.size == (32, 32)
assert front.getchannel('A').getbbox() == (0, 0, 32, 32) and top.getchannel('A').getbbox() == (0, 0, 32, 32)
atlas = Image.new('RGBA', (64, 32), (0, 0, 0, 0))
atlas.paste(front, (0, 0)); atlas.paste(top, (32, 0))
atlas.save('src/assets/orvalis-bau.webp', 'WEBP', lossless=True, method=6)
print('src/assets/orvalis-bau.webp (64, 32)')
