import sys
from PIL import Image
P=sys.argv[1:]; S=Image.new('RGB',(1920,400*len(P)*1))
K=[3,5,7,9,11,13]
S=Image.new('RGB',(1920,267*2*len(P)))
for r,p in enumerate(P):
    for i,k in enumerate((2,5,6,9,10,12)): S.paste(Image.open(f'tests/out/{p}_{k:02d}.png').convert('RGB').resize((640,267*1),box=(0,200,960,600)),(i%3*640,(r*2+i//3)*267))
S.save('tests/out/sheet.png')
