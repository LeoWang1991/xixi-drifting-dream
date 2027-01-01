# 量 moonround.mjs 拍的月亮宽高，并排成一张图
from PIL import Image
import glob,sys
pre=sys.argv[1:] or ['rd']; S=Image.new('RGB',(1500,310*2*len(pre))); n=0
for p in pre:
    for f in sorted(glob.glob(f'tests/out/{p}_*.png')):
        im=Image.open(f).convert('RGB'); g=im.convert('L'); w,h=im.size; H=int(h*.45); px=g.load(); X=[];Y=[]
        for y in range(H):
            for x in range(0,w):
                if px[x,y]> 178: X.append(x);Y.append(y)
        if len(X)<80: print(f,'未见'); n+=1; continue
        X.sort();Y.sort();k=len(X)//200; W=X[-1-k]-X[k]; V=Y[-1-k]-Y[k]; print(f[10:],'宽',W,'高',V,'高/宽 %.2f'%(V/max(W,1))); cx,cy=X[len(X)//2],Y[len(Y)//2]; S.paste(im.crop((cx-60,cy-60,cx+60,cy+60)).resize((290,290),3),(n%5*300,n//5*310)); n+=1
S.save('tests/out/sheet.png')
