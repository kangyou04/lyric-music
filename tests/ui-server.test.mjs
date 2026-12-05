import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {createUiServer} from '../scripts/ui-server.mjs';
const withServer=async fn=>{const server=createUiServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));try{await fn(`http://127.0.0.1:${server.address().port}`);}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}};

test('desktop shutdown closes only its own dynamically assigned loopback server',async()=>{
  const first=createUiServer(),second=createUiServer();
  await Promise.all([first,second].map(server=>new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))));
  const firstUrl=`http://127.0.0.1:${first.address().port}`,secondUrl=`http://127.0.0.1:${second.address().port}`;
  try{
    await first.shutdown();
    assert.equal(first.listening,false);
    assert.equal((await fetch(secondUrl+'/api/status')).status,200);
    await assert.rejects(fetch(firstUrl+'/api/status'));
  }finally{await second.shutdown();}
});
test('screen serves only local assets with a restrictive content policy',()=>withServer(async base=>{
  const response=await fetch(base);assert.equal(response.status,200);assert.match(response.headers.get('content-security-policy'),/default-src 'self'/);assert.match(await response.text(),/MP3만 올려도 재생/);
}));
test('server rejects cross-origin requests and DNS rebinding hostnames',()=>withServer(async base=>{
  assert.equal((await fetch(base+'/api/session',{headers:{Origin:'https://other.example'}})).status,403);
  const hostileHostStatus=await new Promise((resolve,reject)=>{const request=http.request(base+'/api/session',{headers:{Host:'attacker.example'}},response=>{response.resume();response.on('end',()=>resolve(response.statusCode));});request.on('error',reject);request.end();});
  assert.equal(hostileHostStatus,403);
}));
test('upload requires an unguessable session token',()=>withServer(async base=>{
  const response=await fetch(base+'/api/upload/audio',{method:'PUT',headers:{'X-Filename':'song.mp3'},body:'data'});
  assert.equal(response.status,403);
}));
test('cancel requires a token and cannot stop an unrelated process while idle',()=>withServer(async base=>{
  assert.equal((await fetch(base+'/api/cancel',{method:'POST'})).status,403);
  const {token}=await (await fetch(base+'/api/session')).json();
  assert.equal((await fetch(base+'/api/cancel',{method:'POST',headers:{'X-MusicStep-Token':token}})).status,409);
  assert.equal((await (await fetch(base+'/api/status')).json()).state,'idle');
}));
test('unsupported uploaded file cannot become an executable in the project',()=>withServer(async base=>{
  const {token}=await (await fetch(base+'/api/session')).json();
  const response=await fetch(base+'/api/upload/audio',{method:'PUT',headers:{'X-MusicStep-Token':token,'X-Filename':'payload.exe'},body:'not-an-audio'});
  assert.equal(response.status,400);
}));
test('render with incomplete inputs fails before launching a worker',()=>withServer(async base=>{
  const {token}=await (await fetch(base+'/api/session')).json();
  assert.equal((await fetch(base+'/api/render',{method:'POST',headers:{'X-MusicStep-Token':token}})).status,400);
  assert.equal((await (await fetch(base+'/api/status')).json()).state,'idle');
}));
test('server cannot expose project configuration or arbitrary files',()=>withServer(async base=>{
  for(const route of ['/package.json','/.npmrc','/api/download','/scripts/environment.mjs'])assert.equal((await fetch(base+route)).status,404);
  assert.equal((await fetch(base+'/video-format.mjs')).status,200);
}));
test('render rejects invalid aspect ratio header',()=>withServer(async base=>{
  const {token}=await (await fetch(base+'/api/session')).json();
  assert.equal((await fetch(base+'/api/upload/audio',{method:'PUT',headers:{'X-MusicStep-Token':token,'X-Filename':'a.mp3'},body:'data'})).status,200);
  assert.equal((await fetch(base+'/api/upload/srt',{method:'PUT',headers:{'X-MusicStep-Token':token,'X-Filename':'a.srt'},body:'1\n00:00:00,000 --> 00:00:01,000\nhi'})).status,200);
  const response=await fetch(base+'/api/render',{method:'POST',headers:{'X-MusicStep-Token':token,'X-MusicStep-Aspect':'invalid'}});
  assert.equal(response.status,400);
}));
