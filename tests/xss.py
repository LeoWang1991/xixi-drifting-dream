"""信里的攻击写法：服务端收下后不剩标签。python3 tests/xss.py"""
import sys,importlib.util
sp=importlib.util.spec_from_file_location('b','server/bottles.py'); m=importlib.util.module_from_spec(sp); sp.loader.exec_module(m)
A=['<script>alert(1)</script>晚安','晚安<img src=x onerror=alert(1)>','<<b>script>alert(1)<</b>/script>你好','<svg/onload=alert(1)>你好','你好<br>晚安<br/>','&lt;script&gt;alert(1)&lt;/script&gt;你好','<a href="javascript:alert(1)">点我</a>','<iframe srcdoc="x">晚安','＜script＞晚安','<scr\u200bipt>alert(1)</scr\u200bipt>你好','<!--x-->晚安','晚安<img src=x onerror=alert(1) ']
for a in A:
    r=m.tidy(a,200,10); import re; print('PASS' if r is not None and not re.search(r'<\s*/?[a-zA-Z!?]',r) and '&lt' not in r else 'FAIL',repr(a),'→',repr(r))
for a in ['我 <3 这条河','1 < 2 > 0','a & b','晚安 :>']: print('PASS' if m.tidy(a,200,10)==a else 'FAIL','留着',a,m.tidy(a,200,10))
