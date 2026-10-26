import {spawn} from 'node:child_process';
import {readFile,lstat,unlink} from 'node:fs/promises';
import path from 'node:path';

// Only accept the captured ChildProcess, never a PID received over HTTP.
export async function stopProcessTree(child){
  if(child.exitCode!==null||child.signalCode!==null)return;
  if(!Number.isInteger(child.pid)||child.pid<2)throw new Error('제작 프로세스를 확인할 수 없습니다.');
  if(process.platform==='win32'){
    const executable=path.join(process.env.SystemRoot||'C:\\Windows','System32','taskkill.exe');
    await new Promise((resolve,reject)=>{
      const killer=spawn(executable,['/PID',String(child.pid),'/T','/F'],{shell:false,windowsHide:true,stdio:'ignore'});
      killer.once('error',reject);
      killer.once('close',code=>code===0||child.exitCode!==null||child.signalCode!==null?resolve():reject(new Error('제작을 중단하지 못했습니다. 다시 시도해주세요.')));
    });
  }else{
    try{process.kill(-child.pid,'SIGTERM');}catch(error){if(error.code!=='ESRCH')throw error;}
  }
}

export async function releaseCancelledLock(root,pid,run){
  const file=path.join(root,'.musicstep','make-video.lock');
  try{
    if((await lstat(file)).isSymbolicLink())throw new Error('연결된 잠금 파일은 제거하지 않습니다.');
    const lock=JSON.parse(await readFile(file,'utf8'));
    if(lock.pid===pid&&path.resolve(lock.run)===path.resolve(run))await unlink(file);
  }catch(error){if(error.code!=='ENOENT')throw error;}
}
