from PIL import Image
n=['day','night','pad','bam','snow','star']; W=Image.new('RGB',(1920,1080+340))
for i,k in enumerate(n):
    W.paste(Image.open(f'tests/out/nw_d_rise_{k}.png').convert('RGB').resize((640,360)),(i%3*640,i//3*360))
    W.paste(Image.open(f'tests/out/nw_p_rise_{k}.png').convert('RGB').resize((320,692)),(i*320,720))
W.save('tests/out/sheet.png')
