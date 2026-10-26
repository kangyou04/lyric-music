import {statSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {UserError} from './workflow.mjs';
export function compositorPackage(platform=process.platform,arch=process.arch){
  if(platform==='darwin'&&['arm64','x64'].includes(arch))return `@remotion/compositor-darwin-${arch}`;
  if(platform==='win32'&&arch==='x64')return '@remotion/compositor-win32-x64-msvc';
  throw new UserError('이 배포판은 macOS(Apple Silicon/Intel)와 Windows x64용입니다. 현재 운영체제 또는 Node.js 종류를 확인해주세요.');
}
const tools=new Map();
const isFile=file=>{try{return path.isAbsolute(file)&&statSync(file).isFile();}catch{return false;}};
export function resolveMediaTool(name,env=process.env){
  if(!['ffmpeg','ffprobe'].includes(name))throw new UserError('지원하지 않는 도구입니다.');
  const override=env[`MUSICSTEP_${name.toUpperCase()}`];
  const searchPath=Object.entries(env).find(([key])=>key.toLowerCase()==='path')?.[1]||'';
  const candidates=override?[override]:searchPath.split(path.delimiter).filter(directory=>path.isAbsolute(directory)).map(directory=>path.join(directory,name+(process.platform==='win32'?'.exe':'')));
  const found=candidates.find(isFile);
  if(!found)throw new UserError(`${name} 실행 파일이 없습니다. 설치된 도구의 절대 경로를 MUSICSTEP_${name.toUpperCase()}에 지정해주세요. 자동 다운로드는 하지 않습니다.`);
  return path.resolve(found);
}
export function mediaTool(name){if(!tools.has(name))tools.set(name,resolveMediaTool(name));return tools.get(name);}
export function browserExecutable(env=process.env){
  const candidates=env.MUSICSTEP_BROWSER?[env.MUSICSTEP_BROWSER]:process.platform==='win32'?[
    ...[env.PROGRAMFILES,env['PROGRAMFILES(X86)'],env.ProgramFiles,env['ProgramFiles(x86)']].filter(Boolean).flatMap(base=>[
      path.join(base,'Google','Chrome','Application','chrome.exe'),path.join(base,'Microsoft','Edge','Application','msedge.exe')]),
    ...(env.LOCALAPPDATA?[path.join(env.LOCALAPPDATA,'Google','Chrome','Application','chrome.exe')]:[])
  ]:['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'];
  const found=candidates.find(isFile);
  if(!found)throw new UserError('Chrome 또는 Edge가 없습니다. 설치된 브라우저의 절대 경로를 MUSICSTEP_BROWSER에 지정해주세요. 자동 다운로드는 하지 않습니다.');
  return path.resolve(found);
}
export function prepareMediaTools(root){
  for(const name of ['ffmpeg','ffprobe']){
    const file=mediaTool(name);
    const relative=path.relative(root,file);
    if(!relative.startsWith('..'+path.sep)&&!path.isAbsolute(relative))throw new UserError('프로젝트 안의 실행 도구는 사용하지 않습니다. 외부에 설치된 FFmpeg를 지정해주세요.');
    try{execFileSync(file,['-version'],{stdio:'pipe',windowsHide:true,timeout:10000});}
    catch(error){throw new UserError(`${name} 실행 확인에 실패했습니다. 설치 경로와 권한을 확인해주세요.`,{cause:error});}
  }
}
