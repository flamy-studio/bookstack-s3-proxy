#!/usr/bin/env python3
"""Exercise the actual edge policy with a local HTTP double (not a real S3 service).
Only listen address, resolver, upstream address and temporary cache path are adapted.
Requires nginx on PATH and permission to bind local unprivileged TCP ports.
"""
import http.client
import http.server
import pathlib
import shutil
import socket
import subprocess
import tempfile
import threading
import time

ROOT = pathlib.Path(__file__).resolve().parents[1]
BODY = b'0123456789'
ETAG = '"test"'
MODIFIED = 'Thu, 01 Jan 2026 00:00:00 GMT'
class Handler(http.server.BaseHTTPRequestHandler):
    calls = []
    protocol_version = 'HTTP/1.1'
    def log_message(self, *args): pass
    def do_HEAD(self): self.serve(False)
    def do_GET(self): self.serve(True)
    def serve(self, body):
        self.calls.append((self.command, self.path, self.headers.get('Range')))
        code, data, extra = 200, BODY, {}
        if self.path == '/health': data = b'ok'
        elif self.path.startswith('/uploads/files/'):
            code, data = 403, b'Forbidden'
        elif self.headers.get('If-None-Match') == ETAG:
            code, data = 304, b''
        elif self.headers.get('Range') == 'bytes=2-4' and self.headers.get('If-Range') in (None, ETAG):
            code, data, extra = 206, BODY[2:5], {'Content-Range':'bytes 2-4/10'}
        self.send_response(code)
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Content-Type','image/png')
        self.send_header('Cache-Control','public, max-age=300' if code == 200 else 'no-store')
        self.send_header('ETag',ETAG)
        self.send_header('Last-Modified',MODIFIED)
        self.send_header('Accept-Ranges','bytes')
        for k,v in extra.items(): self.send_header(k,v)
        self.end_headers()
        if body and data: self.wfile.write(data)

def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1',0))
        return s.getsockname()[1]

def main():
    nginx = shutil.which('nginx')
    if not nginx: raise SystemExit('nginx not installed')
    upstream = http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
    thread = threading.Thread(target=upstream.serve_forever,daemon=True); thread.start()
    port = free_port()
    with tempfile.TemporaryDirectory(prefix='bookstack-edge-') as tmp:
        root = pathlib.Path(tmp)
        for name in ['cache','client','proxy','fastcgi','uwsgi','scgi']: (root/name).mkdir()
        edge = (ROOT/'nginx/media.conf').read_text().replace('listen 80 default_server;',f'listen 127.0.0.1:{port} default_server;').replace('/var/cache/nginx/bookstack_media',str(root/'cache')).replace('http://bookstack-media:8080',f'http://127.0.0.1:{upstream.server_port}').replace('resolver 127.0.0.11 valid=10s ipv6=off;','')
        (root/'edge.conf').write_text(edge)
        (root/'nginx.conf').write_text('daemon off;\nmaster_process off;\nworker_processes 1;\nerror_log stderr warn;\npid '+str(root/'nginx.pid')+';\nevents { worker_connections 128; }\nhttp {\n'+''.join(f'{name}_temp_path {root/name};\n' for name in ['client_body','proxy','fastcgi','uwsgi','scgi']).replace(str(root/'client_body'),str(root/'client'))+'include '+str(root/'edge.conf')+';\n}\n')
        command = [nginx,'-p',tmp+'/', '-c',str(root/'nginx.conf')]
        subprocess.run(command+['-t'],check=True)
        proc = subprocess.Popen(command,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        def request(path='/uploads/images/a.png', method='GET', headers=None):
            c=http.client.HTTPConnection('127.0.0.1',port,timeout=5)
            try:
                c.request(method,path,headers=headers or {}); r=c.getresponse(); return r.status,dict((k.lower(),v) for k,v in r.getheaders()),r.read()
            finally: c.close()
        try:
            for _ in range(50):
                try:
                    assert request('/health')[0]==200; break
                except OSError: time.sleep(.1)
            else: raise AssertionError('nginx did not start')
            a=request(); assert a[0]==200 and a[2]==BODY and a[1].get('x-cache-status')=='MISS',a
            b=request(); assert b[0]==200 and b[2]==BODY and b[1].get('x-cache-status')=='HIT',b
            h=request(method='HEAD'); assert h[0]==200 and h[2]==b'' and h[1].get('content-length')=='10',h
            r=request(headers={'Range':'bytes=2-4'}); assert r[0]==206 and r[2]==b'234' and r[1].get('content-range')=='bytes 2-4/10',r
            r=request(headers={'Range':'bytes=2-4','If-Range':'"other"'}); assert r[0]==200 and r[2]==BODY,r
            r=request(headers={'If-None-Match':ETAG}); assert r[0]==304,r
            r=request(headers={'If-None-Match':'"other"','If-Modified-Since':MODIFIED}); assert r[0]==200,r
            assert request('/uploads/files/private.txt')[0]==403
            assert request('/not-media')[0]==404
            assert request(method='POST')[0]==405
            assert request()[1].get('x-cache-status')=='HIT'
            print('PASS: nginx syntax + 12 HTTP scenarios (local backend double)')
        finally:
            proc.terminate(); proc.wait(timeout=5); upstream.shutdown(); upstream.server_close()
if __name__=='__main__': main()
