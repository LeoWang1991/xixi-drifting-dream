import sys
from PIL import Image,ImageChops
S=sys.argv[1:]; W=Image.new('RGB',(1500,470*len(S)))
for r,s in enumerate(S):
    a,b=[Image.open(f'tests/out/ab{s}_{i}.png').convert('RGB') for i in (0,1)]; h=ImageChops.difference(a,b).convert('L').histogram(); n=sum(h); print(s,'平均差',round(sum(i*v for i,v in enumerate(h))/n,2),'差>24%',round(100*sum(h[24:])/n,2)); W.paste(a.resize((750,469)),(0,r*470)); W.paste(b.resize((750,469)),(750,r*470))
W.save('tests/out/sheet.png')
