const {test,before,after} = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const {spawn} = require('node:child_process');
const {once} = require('node:events');
const {setTimeout: sleep} = require('node:timers/promises');
const data=Buffer.from('0123456789');
const etag='"test-etag"';
const modified='Thu, 01 Jan 2026 00:00:00 GMT';
let s3,app,base,logs='',calls=[];
async function listen(server){server.listen(0,'127.0.0.1');await once(server,'listening');return server.address().port;}
before(async()=>{
  s3=http.createServer((req,res)=>{
    calls.push({method:req.method,url:req.url,range:req.headers.range,signed: Boolean(req.headers.authorization?.startsWith('AWS4-HMAC-SHA256'))});
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
    if(req.url.includes('denied')){res.writeHead(403).end();return;}
    if(req.url.includes('missing')){res.writeHead(404).end();return;}
    if(req.url.includes('slow')){return;}
    const headers={'Content-Type':'image/png','ETag':etag,'Last-Modified':modified,'Content-Length':data.length};
    if(req.headers.range && !req.url.includes('bad-range')){
      const m=/bytes=(\d+)-(\d+)/.exec(req.headers.range);const a=+m[1],b=+m[2];
      res.writeHead(206,{...headers,'Content-Range':`bytes ${a}-${b}/${data.length}`,'Content-Length':b-a+1}).end(data.subarray(a,b+1));return;
    }
    res.writeHead(200,headers).end(req.method==='HEAD'?undefined:data);
  });
  const s3port=await listen(s3);const probe=http.createServer();const port=await listen(probe);await new Promise(r=>probe.close(r));
  base=`http://127.0.0.1:${port}`;
  app=spawn(process.execPath,['dist/index.js'],{cwd:require('node:path').join(__dirname,'..'),env:{...process.env,PORT:String(port),S3_ENDPOINT:`http://127.0.0.1:${s3port}`,S3_ACCESS_KEY:'test-key',S3_SECRET_KEY:'test-secret',S3_BUCKET:'test-bucket',S3_PREFIX:'bookstack',S3_HEALTH_KEY:'bookstack/uploads/images/a.png',MEDIA_ALLOWED_PREFIXES:'/uploads/images',MEDIA_ENABLE_ETAG:'true',MEDIA_ENABLE_RANGE:'true',HEAD_TIMEOUT_MS:'1000',STREAM_TIMEOUT_MS:'1500',REQUEST_TIMEOUT_MS:'1000',LOG_LEVEL:'info'},stdio:['ignore','pipe','pipe']});
  app.stdout.on('data',b=>logs+=b);app.stderr.on('data',b=>logs+=b);
  for(let i=0;i<100;i++){try{if((await fetch(base+'/health')).ok)return;}catch{} if(app.exitCode!==null)break;await sleep(100);}
  throw new Error('App failed to start: '+logs);
});
after(async()=>{if(app&&app.exitCode===null){const done=once(app,'exit');app.kill('SIGTERM');const kill=setTimeout(()=>app.kill('SIGKILL'),3000);await done;clearTimeout(kill);} if(s3){s3.closeAllConnections();await new Promise(r=>s3.close(r));}});
const media='/uploads/images/a.png';
async function request(path=media,opts={}){const r=await fetch(base+path,opts);return {status:r.status,headers:r.headers,body:await r.text()};}
test('health and readiness',async()=>{assert.equal((await request('/health')).status,200);assert.equal((await request('/ready')).status,200);});
test('GET is signed and has correct headers and body; no HEAD',async()=>{calls=[];const r=await request();assert.equal(r.status,200);assert.equal(r.body,data.toString());assert.equal(r.headers.get('content-type'),'image/png');assert.equal(r.headers.get('content-length'),'10');assert.equal(r.headers.get('etag'),etag);assert.equal(r.headers.get('x-content-type-options'),'nosniff');assert.ok(r.headers.get('content-security-policy').includes('sandbox'));assert.equal(calls.length,1);assert.equal(calls[0].method,'GET');assert.equal(calls[0].url.split('?')[0],'/test-bucket/bookstack/uploads/images/a.png');assert.ok(calls[0].signed);});
test('HEAD',async()=>{const r=await request(media,{method:'HEAD'});assert.equal(r.status,200);assert.equal(r.headers.get('content-length'),'10');assert.equal(r.body,'');});
test('conditional hit and miss',async()=>{assert.equal((await request(media,{headers:{'If-None-Match':etag}})).status,304);const r=await request(media,{headers:{'If-None-Match':'"other"','If-Modified-Since':modified}});assert.equal(r.status,200);assert.equal(r.body,data.toString());});
test('range and If-Range',async()=>{const r=await request(media,{headers:{Range:'bytes=2-4','If-Range':etag}});assert.equal(r.status,206);assert.equal(r.body,'234');assert.equal(r.headers.get('content-range'),'bytes 2-4/10');assert.equal((await request(media,{headers:{Range:'bytes=2-4','If-Range':'"other"'}})).status,200);assert.equal((await request(media,{headers:{Range:'bytes=99-100'}})).status,416);assert.equal((await request('/uploads/images/bad-range.png',{headers:{Range:'bytes=2-4'}})).status,502);});
test('private path and write rejected without upstream requests',async()=>{calls=[];assert.equal((await request('/uploads/files/private.txt')).status,403);assert.equal((await request('/uploads/images2/a.png')).status,403);assert.equal((await request(media,{method:'POST'})).status,405);assert.equal(calls.length,0);});
test('upstream errors',async()=>{assert.equal((await request('/uploads/images/missing.png')).status,404);assert.equal((await request('/uploads/images/denied.png')).status,502);assert.equal((await request('/uploads/images/slow.png')).status,504);});
test('logs do not contain credentials',()=>{assert.ok(!logs.includes('test-secret'));assert.ok(!logs.includes('test-key'));});
