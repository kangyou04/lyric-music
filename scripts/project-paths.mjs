import {lstat,readdir,mkdir,realpath} from 'node:fs/promises';
import path from 'node:path';

// Check every existing write target before any render writes. Junctions are symlinks in Node.
export async function assertProjectPaths(root){
  for(const folder of ['input','output','public','.musicstep','dist']){
    const walk=async directory=>{
      let info;
      try{info=await lstat(directory);}catch(error){if(error.code==='ENOENT')return;throw error;}
      if(info.isSymbolicLink())throw new Error(`연결 경로에는 쓰지 않습니다: ${directory}`);
      if(info.isDirectory())for(const entry of await readdir(directory))await walk(path.join(directory,entry));
    };
    await walk(path.join(root,folder));
  }
}

export async function prepareProject(root){
  const resolved=await realpath(root);
  await assertProjectPaths(resolved);
  await mkdir(path.join(resolved,'.musicstep','runs'),{recursive:true});
}
