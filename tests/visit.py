"""每日访问数：python3 tests/visit.py（自己起一个临时服务）"""
import subprocess,tempfile,json,urllib.request,time,os,secrets,sys
d=tempfile.mkdtemp(); P='8193'; env={**os.environ,'STATE_DIRECTORY':d,'PORT':P,'ORIGIN':'http://a.test'}
src=open('server/bottles.py').read(); print('PORT' in src)
s=subprocess.Popen([sys.executable,'server/bottles.py'],env=env); time.sleep(1.2)
def go(k,t):
    r=urllib.request.Request(f'http://127.0.0.1:{P}/api/visit',json.dumps({'k':k}).encode(),{'content-type':'application/json','Origin':'http://a.test','Authorization':'Boat '+t})
    try: return urllib.request.urlopen(r).status
    except urllib.error.HTTPError as e: return e.code
A='ABCDEFGHJKMNPQRSTVWX'
T=[A, A[::-1]]
print(go('open',T[0]),go('open',T[0]),go('open',T[1]),go('play',T[0]),go('x',T[0]))
s.terminate(); s.wait(); print(subprocess.run([sys.executable,'server/bottles.py','stats'],env=env,capture_output=True,text=True)); 
