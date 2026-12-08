"""Vidro v2 (ADR 0181): tile 16 x 16 do bloco de vidro (miolo transparente, moldura de 1 px, dois reflexos).
Saída: orvalis_vidro_v2_16x16.png em --out e o ícone do item 178 em assets-src/titan/arte16/ (padrão: pacote Krita, com precedência no atlas). Determinístico; nunca edite o PNG à mão.
Depois: make-orvalis-voxel-arte.py, make-titan-atlas32.py, make-titan-arte32.py."""
import sys
from PIL import Image
D=(67,83,94); F0=(120,159,169); F1=(160,200,210); F2=(214,234,232); WH=(240,248,250)
def new(): return Image.new('RGBA',(16,16),(0,0,0,0))
def px(im,x,y,c,a=255):
    if 0<=x<16 and 0<=y<16: im.putpixel((x,y),c+(a,))
def frame(im,c,a=255):
    for i in range(16):
        for x,y in((i,0),(i,15),(0,i),(15,i)): px(im,x,y,c,a)
def glint(im,pts,c=WH,a=215):
    for x,y in pts: px(im,x,y,c,a)
def vidro():  # moldura fina, miolo transparente, dois reflexos
    im=new(); frame(im,F1)
    for i in range(1,15):
        px(im,i,1,F2,150); px(im,1,i,F2,150)
    glint(im,[(3,8),(4,7),(5,6),(6,5)]+[(3,9),(4,8)][:0]); glint(im,[(3,11),(4,10)],a=170)
    return im

def main():
    out = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else 'assets-src/orvalis-voxel/krita-pixelart-16px'
    vidro().save(f'{out}/orvalis_vidro_v2_16x16.png')
    vidro().save('assets-src/titan/arte16/orvalis_vidro_16x16.png')  # ícone do item 178 (16 px; nunca está também na lista de 32 px)

if __name__ == '__main__':
    main()
