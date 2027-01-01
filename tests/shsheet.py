from PIL import Image
S=Image.new('RGB',(1800,1130)); o=lambda n:Image.open(f'tests/out/sh_{n}.png').convert('RGB')
for i in range(3): S.paste(o(i).resize((600,375)),(i*600,0))
for i in range(5):
  try: S.paste(o(f'p{i}').resize((360,360)),(i*360,385))
  except Exception as e: print(e)
S.paste(o(0).crop((0,300,1440,720)).resize((1290,376)),(0,752)); S.save('tests/out/sheet.png')
