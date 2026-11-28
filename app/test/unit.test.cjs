const test = require('node:test');
const assert = require('node:assert/strict');
Object.assign(process.env, {S3_ENDPOINT:'http://127.0.0.1:9000',S3_ACCESS_KEY:'test-key',S3_SECRET_KEY:'test-secret',S3_BUCKET:'test-bucket',S3_PREFIX:'bookstack',MEDIA_ALLOWED_PREFIXES:'/uploads/images',MEDIA_ENABLE_ETAG:'true',MEDIA_ENABLE_RANGE:'true'});
const {normalizePath,isAllowedPath,pathToS3Key} = require('../dist/utils/path.js');
const {isNotModified,ifRangeMatches,parseRangeHeader} = require('../dist/utils/headers.js');
const {spawnSync} = require('node:child_process');
const meta = {ETag:'"abc"',LastModified:new Date('2026-01-01T00:00:00.500Z')};
test('allowed and disallowed object prefixes',()=>{
  assert.equal(isAllowedPath('/uploads/images/a.png'),true);
  for (const p of ['/uploads/images','/uploads/images2/a.png','/uploads/files/a','/uploads/gallery/a']) assert.equal(isAllowedPath(p),false,p);
});
test('exact decoding and key mapping',()=>{
  assert.equal(normalizePath('/uploads/images/a%20b%25.png'),'/uploads/images/a b%.png');
  assert.equal(normalizePath('/uploads/images/%D1%82%D0%B5%D1%81%D1%82.png'),'/uploads/images/тест.png');
  assert.equal(pathToS3Key('/uploads/images/a..b.png'),'bookstack/uploads/images/a..b.png');
});
for (const p of ['/uploads/images/../a','/uploads/images/%2e%2e/a','/uploads/images/%252e%252e/a','/uploads/images/a%2Fb','/uploads/images/a%5Cb','/uploads/images/a%00b','/uploads/images/a%0Ab','/uploads/images/a//b','/uploads/images/%zz','/uploads/images/./a','/private/a']) test(`reject ${p}`,()=>assert.equal(normalizePath(p),null));
test('range variants',()=>{
  assert.deepEqual(parseRangeHeader('bytes=2-4',10),{start:2,end:4,suffix:false});
  assert.deepEqual(parseRangeHeader('bytes=7-',10),{start:7,end:9,suffix:false});
  assert.deepEqual(parseRangeHeader('bytes=-3',10),{start:7,end:9,suffix:true});
  assert.deepEqual(parseRangeHeader('bytes=8-99',10),{start:8,end:9,suffix:false});
});
for (const r of [undefined,'bytes=','bytes=-','bytes=-0','bytes=10-','bytes=8-7','bytes=0-1,4-5','bytes=9007199254740992-','items=0-1']) test(`invalid range ${r}`,()=>assert.equal(parseRangeHeader(r,10),null));
test('zero-byte range',()=>assert.equal(parseRangeHeader('bytes=0-1',0),null));
test('weak and multiple etags, wildcard, precedence, seconds precision',()=>{
  assert.equal(isNotModified({'if-none-match':'"x", W/"abc"'},meta),true);
  assert.equal(isNotModified({'if-none-match':'*'},{}),true);
  assert.equal(isNotModified({'if-none-match':'"x"','if-modified-since':'Fri, 02 Jan 2026 00:00:00 GMT'},meta),false);
  assert.equal(isNotModified({'if-modified-since':'Thu, 01 Jan 2026 00:00:00 GMT'},meta),true);
});
test('If-Range validators',()=>{
  assert.equal(ifRangeMatches(undefined,meta),true);
  assert.equal(ifRangeMatches(['"abc"','"other"'],meta),false);
  assert.equal(ifRangeMatches(['"abc"'],meta),false);
  assert.equal(ifRangeMatches('"abc"',meta),true);
  assert.equal(ifRangeMatches('W/"abc"',meta),false);
  assert.equal(ifRangeMatches('"other"',meta),false);
  assert.equal(ifRangeMatches('Thu, 01 Jan 2026 00:00:00 GMT',meta),true);
  assert.equal(ifRangeMatches('Fri, 02 Jan 2026 00:00:00 GMT',meta),false);
});
for(const [name,value] of Object.entries({PORT:'8080oops',HEAD_TIMEOUT_MS:'0',MEDIA_ENABLE_RANGE:'maybe',S3_ENDPOINT:'file:///tmp/foo',MEDIA_ALLOWED_PREFIXES:'/uploads',S3_PREFIX:'../other',TRUST_PROXY_HOPS:'-1'})) test(`invalid config ${name}`,()=>{
  const r=spawnSync(process.execPath,['-e','require("./dist/config.js")'],{cwd:require('node:path').join(__dirname,'..'),env:{...process.env,[name]:value}});
  assert.notEqual(r.status,0);
});
