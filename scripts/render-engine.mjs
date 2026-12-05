import {inspectCover} from './workflow.mjs';
import {bundle} from '@remotion/bundler';
import {renderMedia,renderStill,selectComposition,openBrowser} from '@remotion/renderer';
import {copyFile,mkdir,writeFile,stat,readdir,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {analyzeAudio} from './audio-spectrum.mjs';
import {probe} from './workflow.mjs';
import {mediaTool} from './runtime-tools.mjs';
import {renderConcurrency,renderBrowserMode} from './render-settings.mjs';
import {getVideoFormat} from '../src/video-format.mjs';
// Orchestration only. Approved src components and audio analysis are unchanged.
async function resolveBundle() {
  const hash=createHash('sha256');
  const srcFiles=(await readdir('src')).sort();
  for(const name of srcFiles){hash.update(name);hash.update(await readFile(path.join('src',name)));}
  hash.update(await readFile('package.json'));
  const cacheDir=path.resolve('.musicstep','bundle-cache',hash.digest('hex').slice(0,16));
  try{
    const info=await stat(path.join(cacheDir,'index.html'));
    if(info.isFile())return cacheDir;
  }catch{}
  await mkdir(cacheDir,{recursive:true});
  return await bundle({entryPoint:path.resolve('src/index.tsx'),outDir:cacheDir,publicDir:path.resolve('public')});
}
export async function renderVideo(config,{log=console.log,detail=()=>{}}={}) {
  const {duration,cues}=config;
  await mkdir('public/assets',{recursive:true});await mkdir(path.dirname(config.output),{recursive:true});
  await copyFile('node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2','public/assets/PretendardVariable.woff2');
  const audio=`assets/audio${path.extname(config.audio).toLowerCase()}`,cover=`assets/cover${path.extname(config.cover).toLowerCase()}`;
  await copyFile(config.audio,`public/${audio}`);await copyFile(config.cover,`public/${cover}`);
  log('음악의 움직임을 분석하고 있습니다.');
  const spectrum=analyzeAudio(config.audio,duration);
  await writeFile('public/assets/spectrum.json',JSON.stringify(spectrum));
  let background; if(config.background){inspectCover(config.background);background='assets/background'+path.extname(config.background).toLowerCase();await copyFile(config.background,`public/${background}`);}
  const format=getVideoFormat(config.aspect||'landscape');
  const inputProps={background,spectrum:'assets/spectrum.json',title:config.title,audio,cover,duration,cues,theme:config.theme||'midnight',font:config.font||'pretendard',aspect:format.id};
  const serveUrl=await resolveBundle();
  await mkdir(path.join(serveUrl,'assets'),{recursive:true});
  await Promise.all([
    copyFile('public/assets/PretendardVariable.woff2',path.join(serveUrl,'assets','PretendardVariable.woff2')),
    copyFile(`public/${audio}`,path.join(serveUrl,audio)),
    copyFile(`public/${cover}`,path.join(serveUrl,cover)),
    copyFile('public/assets/spectrum.json',path.join(serveUrl,'assets','spectrum.json')),
    ...(background?[copyFile(`public/${background}`,path.join(serveUrl,background))]:[])
  ]);
  const browserOptions={chromeMode:renderBrowserMode(config.browserExecutable),browserExecutable:config.browserExecutable,onBrowserDownload:()=>{throw new Error('자동 브라우저 다운로드는 차단되어 있습니다.');}};
  if(!path.isAbsolute(config.browserExecutable||''))throw new Error('설치된 브라우저의 절대 경로가 필요합니다.');
  const browser=await openBrowser('chrome',{...browserOptions,logLevel:'error'});
  try{
  browserOptions.puppeteerInstance=browser;
  const composition=await selectComposition({...browserOptions,serveUrl,id:'MusicStep',inputProps,logLevel:'error'});
  await renderStill({...browserOptions,serveUrl,composition,inputProps,frame:Math.min(Math.floor(duration*30/2),composition.durationInFrames-1),output:config.preview,logLevel:'error'});
  let last=-1;const encoding={hardwareAcceleration:'disable',crf:18,x264Preset:'superfast'};
  const concurrency=renderConcurrency(undefined,undefined,browserOptions.chromeMode==='headless-shell');
  log(`성능 설정 · 동시 처리 ${concurrency}개 · CPU 고속 인코딩`);
  const renderOptions={...browserOptions,serveUrl,composition,inputProps,codec:'h264',audioCodec:'aac',pixelFormat:'yuv420p',concurrency,outputLocation:config.output,logLevel:'error',onBrowserLog:entry=>detail(JSON.stringify(entry)),onProgress:({progress})=>{const p=Math.floor(progress*10);if(p!==last){last=p;log(`영상 만드는 중 · ${p*10}%`);}}};
  await renderMedia({...renderOptions,...encoding});
  log('완성된 영상이 정상적으로 재생되는지 확인하고 있습니다.');
  const result=probe(config.output),video=result.streams.find(s=>s.codec_type==='video'),audioStream=result.streams.find(s=>s.codec_type==='audio');
  if((await stat(config.output)).size===0||video?.codec_name!=='h264'||video.width!==format.width||video.height!==format.height||video.avg_frame_rate!=='30/1'||audioStream?.codec_name!=='aac'||Math.abs(Number(result.format.duration)-duration)>1/30+.025)throw new Error('출력 파일 규격 검증에 실패했습니다.');
  execFileSync(mediaTool('ffmpeg'),['-v','error','-xerror','-threads','0','-protocol_whitelist','file,pipe','-i',config.output,'-f','null','-'],{stdio:['ignore','pipe','pipe'],windowsHide:true});
  const report={sourceDuration:duration,frameDuration:composition.durationInFrames/30,cueCount:cues.length,title:config.title,theme:inputProps.theme,font:inputProps.font,aspect:format.id,width:format.width,height:format.height,renderSettings:{chromeMode:browserOptions.chromeMode,concurrency,...encoding},output:result};
  await writeFile(config.verification,JSON.stringify(report,null,2));
  return report;
  }finally{await browser.close({silent:true});}
}
