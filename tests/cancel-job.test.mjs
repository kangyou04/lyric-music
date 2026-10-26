import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,mkdir,writeFile,readFile,rm,access} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {stopProcessTree,releaseCancelledLock} from '../scripts/cancel-job.mjs';

test('cancel terminates only the captured worker and its subprocess', {timeout:15000},async()=>{
  const source="const {spawn}=require('node:child_process');const child=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'ignore'});child.once('spawn',()=>console.log(child.pid));setInterval(()=>{},1000);";
  const child=spawn(process.execPath,['-e',source],{detached:process.platform!=='win32',windowsHide:true,stdio:['ignore','pipe','pipe']});
  const closed=once(child,'close');
  try{
    const [chunk]=await once(child.stdout,'data');const grandchild=Number(String(chunk).trim());
    assert.ok(Number.isInteger(grandchild));
    await stopProcessTree(child);await closed;
    assert.throws(()=>process.kill(grandchild,0),error=>error.code==='ESRCH');
  }finally{await stopProcessTree(child);}
});
test('cancel removes only its own lock and preserves inputs and completed videos',async()=>{
  const root=await mkdtemp(path.join(os.tmpdir(),'musicstep-cancel-'));
  try{
    await mkdir(path.join(root,'.musicstep'));const lock=path.join(root,'.musicstep','make-video.lock'),run=path.join(root,'.musicstep','runs','test');
    await writeFile(path.join(root,'original.mp3'),'original');await writeFile(path.join(root,'finished.mp4'),'finished');
    await writeFile(lock,JSON.stringify({pid:123,run}));
    await releaseCancelledLock(root,999,run);assert.equal(JSON.parse(await readFile(lock,'utf8')).pid,123);
    await releaseCancelledLock(root,123,run+'-other');await access(lock);
    await releaseCancelledLock(root,123,run);await assert.rejects(access(lock),{code:'ENOENT'});
    assert.equal(await readFile(path.join(root,'original.mp3'),'utf8'),'original');assert.equal(await readFile(path.join(root,'finished.mp4'),'utf8'),'finished');
  }finally{await rm(root,{recursive:true,force:true});}
});
