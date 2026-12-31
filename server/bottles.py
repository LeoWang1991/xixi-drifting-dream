#!/usr/bin/env python3
"""漂流瓶：只存一串音（第几个音、隔多少毫秒），不存名字、文字、来处。
GET  /boat/api/bottle → {"b":[{"i":编号,"n":[[音,毫秒],…]},…]} 随手捞几只
POST /boat/api/bottle  {"n":[[音,毫秒],…]} → {"i":编号}
来访地址只在内存里用来限速，不落盘。
POST /boat/api/river   {"i":随机号,"g":0|1} → {"w":有没有人作伴,"y":对方为你亮过几次灯}
只在内存里记着此刻在河上的人，四十五秒没有音信就忘掉，不写盘、不记位置。"""
import json, os, random, secrets, sys, threading, time
from collections import defaultdict, deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(os.environ.get('PORT', 8097)); FILE = os.path.join(os.environ.get('STATE_DIRECTORY', '.'), 'bottles.jsonl')
ORIGIN = os.environ.get('ORIGIN', ''); PATH = '/boat/api/bottle'; RIVER = '/boat/api/river'; KEEP = 3000
lock = threading.Lock(); bottles = []; seen = defaultdict(deque); total = deque()

here = {}; polls = defaultdict(deque)
def river(i, glow, now):
    """两两作伴：谁走了，另一个就再等下一位"""
    for k in [k for k, v in here.items() if now - v['t'] > 45]:
        m = here.pop(k).get('m')
        if m in here: here[m]['m'] = None
    me = here.get(i)
    if not me:
        if len(here) >= 2000: return {'w': 0, 'y': 0}
        me = here[i] = {'t': now, 'm': None, 'y': 0, 'g': 0.0}
    me['t'] = now
    if not me['m']:
        free = [k for k, v in here.items() if k != i and not v['m']]
        if free: k = random.choice(free); me['m'] = k; here[k]['m'] = i
    if glow and me['m'] and now - me['g'] > 0.8: me['g'] = now; here[me['m']]['y'] += 1
    return {'w': 1 if me['m'] else 0, 'y': me['y']}

def often(who, now):
    d = polls[who]
    while d and now - d[0] > 60: d.popleft()
    if len(polls) > 5000:
        for k in [k for k, q in polls.items() if not q or now - q[-1] > 60]: del polls[k]
    if len(d) >= 90: return False
    d.append(now); return True

def clean(n):
    """只收 4–48 个音；音高 -5…30，间隔 0…4000 毫秒，合计不过 60 秒"""
    if not isinstance(n, list) or not 4 <= len(n) <= 48: return None
    out = []
    for q in n:
        if not isinstance(q, list) or len(q) != 2 or any(type(v) is not int for v in q): return None
        if not (-5 <= q[0] <= 30 and 0 <= q[1] <= 4000): return None
        out.append([q[0], q[1]])
    return out if sum(q[1] for q in out) <= 60000 else None

def load():
    try:
        with open(FILE, encoding='utf-8') as f:
            for l in f:
                try: b = json.loads(l); n = clean(b['n'])
                except (ValueError, KeyError, TypeError): continue
                if n: bottles.append({'i': str(b['i'])[:16], 'n': n})
    except FileNotFoundError: pass
    del bottles[:-KEEP]

def save(b):
    bottles.append(b)
    if len(bottles) > KEEP + 200:  # 太旧的沉下去
        del bottles[:-KEEP]; t = FILE + '.new'
        with open(t, 'w', encoding='utf-8') as f: f.writelines(json.dumps(x, separators=(',', ':')) + '\n' for x in bottles)
        os.replace(t, FILE)
    else:
        with open(FILE, 'a', encoding='utf-8') as f: f.write(json.dumps(b, separators=(',', ':')) + '\n')

def allow(who, now):
    for d, span in ((seen[who], 600), (total, 3600)):
        while d and now - d[0] > span: d.popleft()
    if len(seen) > 5000:
        for k in [k for k, d in seen.items() if not d or now - d[-1] > 600]: del seen[k]
    if len(seen[who]) >= 6 or len(total) >= 400: return False
    seen[who].append(now); total.append(now); return True

class H(BaseHTTPRequestHandler):
    server_version = 'boat'; sys_version = ''; timeout = 10
    def log_message(self, *a): pass
    def out(self, code, o):
        b = json.dumps(o, separators=(',', ':')).encode(); self.send_response(code)
        for k, v in (('Content-Type', 'application/json'), ('Content-Length', str(len(b))), ('Cache-Control', 'no-store'), ('X-Content-Type-Options', 'nosniff')): self.send_header(k, v)
        self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        if self.path.split('?')[0] != PATH: return self.out(404, {})
        with lock: b = random.sample(bottles, min(8, len(bottles)))
        self.out(200, {'b': b})
    def do_POST(self):
        self.close_connection = True
        if self.path not in (PATH, RIVER): return self.out(404, {})
        if ORIGIN and self.headers.get('Origin') != ORIGIN: return self.out(403, {})
        try: size = int(self.headers.get('Content-Length', ''))
        except ValueError: return self.out(411, {})
        if not 0 < size <= 1200: return self.out(413, {})
        if self.path == RIVER:
            try: q = json.loads(self.rfile.read(size)); i = q['i']
            except (ValueError, KeyError, TypeError, RecursionError): i = None
            if not isinstance(i, str) or len(i) != 16 or any(c not in '0123456789abcdef' for c in i): return self.out(400, {})
            now = time.monotonic()
            with lock: r = river(i, q.get('g') == 1, now) if often('p' + (self.headers.get('X-Forwarded-For') or self.client_address[0]).split(',')[-1].strip(), now) else None
            return self.out(200, r) if r else self.out(429, {})
        try: n = clean(json.loads(self.rfile.read(size))['n'])
        except (ValueError, KeyError, TypeError, RecursionError): n = None
        if not n: return self.out(400, {})
        who = (self.headers.get('X-Forwarded-For') or self.client_address[0]).split(',')[-1].strip()
        with lock:
            if not allow(who, time.monotonic()): return self.out(429, {})
            b = {'i': secrets.token_hex(5), 'n': n}
            try: save(b)
            except OSError as e: print('存不下:', e, file=sys.stderr, flush=True); return self.out(507, {})
        self.out(201, {'i': b['i']})

if __name__ == '__main__':
    load(); ThreadingHTTPServer.daemon_threads = True; ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
