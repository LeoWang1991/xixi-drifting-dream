from PIL import Image
import sys
o=lambda n:Image.open(f'tests/out/{n}.png').convert('RGB'); N=sys.argv[1:]; S=Image.new('RGB',(1920,405*((len(N)+2)//3)))
for i,n in enumerate(N): S.paste(o(n).resize((640,400)),((i%3)*640,(i//3)*405))
S.save('tests/out/sheet.png')
