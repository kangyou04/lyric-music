import {mkdir,open,writeFile,copyFile,unlink,lstat,readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {outputName} from './output-name.mjs';
import {publishVideo} from './publish-video.mjs';
import {checkEnvironment} from './environment.mjs';
import {validateInput,normalizedSrt,UserError} from './workflow.mjs';
import {prepareProject} from './project-paths.mjs';
import {getTheme} from '../src/themes.mjs';
import {getFont} from '../src/fonts.mjs';
import {getVideoFormat} from '../src/video-format.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
process.chdir(root);
const checkOnly=process.argv.includes('--check');
const jobIndex=process.argv.indexOf('--job');
const jobId=jobIndex===-1?null:process.argv[jobIndex+1];
if(jobIndex!==-1&&!/^[a-f0-9-]{36}$/.test(jobId||''))throw new Error('잘못된 작업 ID입니다.');
const runId=jobId?'ui-'+jobId:new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID().slice(0,8);
const run=path.join(root,'.musicstep','runs',runId);
const lockPath=path.join(root,'.musicstep','make-video.lock');
let lock,stage='환경 확인';const details=[];
const detail=value=>details.push(String(value));
try {
  await prepareProject(root);
  await mkdir(run,{recursive:true});
  try{lock=await open(lockPath,'wx');await lock.writeFile(JSON.stringify({pid:process.pid,started:new Date().toISOString(),run}));}
  catch(error){if(error.code==='EEXIST')throw new UserError('다른 영상 제작 작업이 진행 중이거나 이전 작업이 비정상 종료되었습니다. 진행 중인 작업이 없다면 앱을 다시 시작해주세요.');throw error;}
  console.log('리릭 뮤직 · 영상 제작 준비');
  const environment=await checkEnvironment(root,{detail});
  stage='입력 파일 확인';
  const input=await validateInput(jobId?path.join(root,'.musicstep','ui',jobId,'input'):path.join(root,'input'));
  const settings=jobId?JSON.parse(await readFile(path.join(root,'.musicstep','ui',jobId,'config.json'),'utf8')):{};
  const theme=getTheme(settings.theme).id,font=getFont(settings.font).id,aspect=getVideoFormat(settings.aspect).id;
  const customTitle=typeof settings.title==='string'?settings.title.replace(/[\r\n\t]+/g,' ').trim().slice(0,120):'';
  const title=customTitle||input.title;
  console.log(`곡 제목: ${title}\n음원 길이: ${input.duration.toFixed(3)}초 · 가사 ${input.cues.length}개`);
  if(checkOnly){console.log('준비가 완료되었습니다. 음원·커버·가사와 실행 환경에 문제가 없습니다.');}
  else {
    const output=path.join(root,'output',outputName(title));
    let previous;
    try{previous=await lstat(output);if(!previous.isFile())throw new UserError('같은 이름의 출력 경로가 일반 파일이 아닙니다. output 폴더의 해당 경로를 확인해주세요.');}catch(error){if(error.code!=='ENOENT')throw error;}
    await writeFile(path.join(run,'normalized.srt'),normalizedSrt(input.cues));
    await writeFile(path.join(run,'input.json'),JSON.stringify({audio:input.audio,cover:input.cover,srt:input.srt,title,duration:input.duration,aspect,output},null,2));
    // Snapshot the validated inputs: editing input during a render cannot change its contents.
    const audio=path.join(run,`audio${path.extname(input.audio).toLowerCase()}`),cover=path.join(run,`cover${path.extname(input.cover).toLowerCase()}`);
    await copyFile(input.audio,audio);await copyFile(input.cover,cover);
    stage='영상 생성';
    const {renderVideo}=await import('./render-engine.mjs');
    const temporary=path.join(run,'render.mp4');
    await renderVideo({...input,title,...environment,theme,font,aspect,background:settings.background&&/^background\.(png|jpe?g)$/.test(settings.background)?path.join(root,'.musicstep','ui',jobId,settings.background):undefined,audio,cover,output:temporary,preview:path.join(run,'preview.png'),verification:path.join(run,'verification.json')},{detail});
    stage='완성 영상 저장';await mkdir(path.dirname(output),{recursive:true});
    const backup=await publishVideo(temporary,output,path.join(root,'output','previous',runId));
    if(backup)console.log(`이전 영상 보관: ${backup}`);
    console.log(`\n영상이 완성되었습니다.\n${output}`);
    await writeFile(path.join(run,'result.json'),JSON.stringify({status:'complete',output,preview:path.join(run,'preview.png'),duration:input.duration},null,2));
  }
}catch(error){
  detail(error.stack);if(error.cause)detail(error.cause.stack||error.cause);if(error.stderr)detail(String(error.stderr));
  console.error(`\n${error instanceof UserError?error.message:`${stage} 중 문제가 생겼습니다. 원본 파일은 변경하지 않았습니다. 아래 제작 기록을 확인한 뒤 다시 시도해주세요.`}`);
  console.error(`제작 기록: ${path.join(run,'details.log')}`);process.exitCode=1;
}finally{
  try{await writeFile(path.join(run,'details.log'),details.join('\n'));}catch{}
  if(lock){await lock.close();await unlink(lockPath);}
}
