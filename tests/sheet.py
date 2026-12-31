import sys,glob
from PIL import Image
fs=sorted(glob.glob(sys.argv[1])); c=int(sys.argv[2]); w=int(sys.argv[3]); ims=[Image.open(f).convert('RGB') for f in fs]; h=int(w*ims[0].height/ims[0].width); r=-(-len(ims)//c); S=Image.new('RGB',(c*w,r*h))
for i,m in enumerate(ims): S.paste(m.resize((w,h),Image.LANCZOS),(i%c*w,i//c*h))
S.save('tests/out/sheet.png')
