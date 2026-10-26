import {readFile,access} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {compositorPackage,prepareMediaTools,browserExecutable} from './runtime-tools.mjs';
import {UserError} from './workflow.mjs';
export async function dependencyProblems(root){
  const pkg=JSON.parse(await readFile(path.join(root,'package.json'),'utf8'));
  const issues=[];
  for(const [name,version] of Object.entries(pkg.dependencies)){
    try{const installed=JSON.parse(await readFile(path.join(root,'node_modules',name,'package.json'),'utf8'));if(installed.version!==version)issues.push(`${name}: 버전 불일치`);}catch{issues.push(`${name}: 설치 필요`);}
  }
  for(const file of ['node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2','node_modules/@remotion/renderer/dist/index.js','node_modules/@remotion/bundler/dist/index.js']){
    try{await access(path.join(root,file));}catch{issues.push(`${file}: 파일 누락`);}
  }
  return issues;
}
export async function checkEnvironment(root,{detail=()=>{}}={}){
  if(Number(process.versions.node.split('.')[0])<22)throw new UserError('영상 제작에는 Node.js 22 이상이 필요합니다. 설치 동의를 확인한 뒤 업데이트하고, 버전 확인 후 현재 영상 제작을 이어서 진행합니다.');
  try{await access(path.join(root,'package-lock.json'));await access(path.join(root,'src/index.tsx'));}catch{throw new UserError('프로젝트에 필요한 파일이 없습니다. 리릭 뮤직 프로젝트 폴더 전체를 열었는지 확인해주세요.');}
  compositorPackage();
  const issues=await dependencyProblems(root);
  const importsReady=()=>{
    try{execFileSync(process.execPath,['--input-type=module','-e',"await Promise.all(['remotion','react','@remotion/renderer','@remotion/bundler'].map(name=>import(name)))"],{cwd:root,stdio:'pipe'});return true;}
    catch(error){detail(error.stderr?String(error.stderr):error.stack);return false;}
  };
  if(!issues.length&&!importsReady())issues.push('구성 요소를 불러올 수 없어 복구가 필요합니다.');
  if(issues.length){
    detail(issues.join('\n'));
    throw new UserError('필요한 구성 요소가 없습니다. README를 확인하고 최초 1회 npm.cmd ci --ignore-scripts를 실행해주세요. 자동 설치는 하지 않습니다.');
  }
  prepareMediaTools(root);
  return {browserExecutable:browserExecutable()};
}
