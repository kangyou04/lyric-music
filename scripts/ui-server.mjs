import http from 'node:http';
import {createReadStream,createWriteStream} from 'node:fs';
import {readFile,mkdir,copyFile,stat,writeFile,unlink,rm} from 'node:fs/promises';
import {pipeline} from 'node:stream/promises';
import {Transform} from 'node:stream';
import {randomUUID,timingSafeEqual} from 'node:crypto';
import {spawn} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {outputName} from './output-name.mjs';
import {prepareProject} from './project-paths.mjs';
import {stopProcessTree,releaseCancelledLock} from './cancel-job.mjs';
import {getTheme} from '../src/themes.mjs';
import {FONTS,getFont} from '../src/fonts.mjs';
import {getVideoFormat} from '../src/video-format.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const kinds={background:{extensions:['.jpg','.jpeg','.png'],limit:20*1024*1024},audio:{extensions:['.mp3','.wav'],limit:256*1024*1024},cover:{extensions:['.jpg','.jpeg','.png'],limit:20*1024*1024},srt:{extensions:['.srt'],limit:2*1024*1024}};
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.woff2':'font/woff2','.ttf':'font/ttf','.png':'image/png','.wav':'audio/wav','.mp4':'video/mp4'};
const fontRoutes=Object.fromEntries(FONTS.flatMap(font=>font.faces.map(face=>['/'+face.asset,'public/'+face.asset])));
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
export function createUiServer(){
  const token=randomUUID(),uploads=new Map();
  let active=null,busy=false,job={state:'idle',progress:0,message:'음원을 선택하면 미리보기가 시작됩니다.'};
  const server=http.createServer(async(req,res)=>{
    const port=server.address()?.port;
    const origin=`http://127.0.0.1:${port}`;
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'");
    const json=(value,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value));};
    const send=async(file,download=false)=>{
      const info=await stat(file);if(!info.isFile())throw fail('파일을 찾을 수 없습니다.',404);
      res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
      res.setHeader('Content-Length',info.size);
      if(download)res.setHeader('Content-Disposition',`attachment; filename="lyric-video.mp4"; filename*=UTF-8''${encodeURIComponent(path.basename(file))}`);
      await pipeline(createReadStream(file),res);
    };
    try{
      if(req.headers.host!==`127.0.0.1:${port}`)throw fail('허용되지 않은 호스트입니다.',403);
      if(req.headers.origin&&req.headers.origin!==origin)throw fail('다른 사이트의 접근은 허용하지 않습니다.',403);
      if(req.headers['sec-fetch-site']==='cross-site')throw fail('다른 사이트의 접근은 허용하지 않습니다.',403);
      const url=new URL(req.url,origin),route=url.pathname;
      if(req.method==='GET'){
        const files={...fontRoutes,'/':'ui/index.html','/app.js':'ui/app.js','/style.css':'ui/style.css','/font.woff2':'public/assets/PretendardVariable.woff2','/fonts.mjs':'src/fonts.mjs','/parse-srt.mjs':'scripts/parse-srt.mjs','/lyric-layout.mjs':'src/lyric-layout.mjs','/themes.mjs':'src/themes.mjs','/video-format.mjs':'src/video-format.mjs','/sample/audio':'samples/demo/안전 버전 테스트.wav','/sample/cover':'samples/demo/cover.png','/sample/srt':'samples/demo/lyrics.srt'};
        if(files[route])return await send(path.join(root,files[route]));
        if(route==='/api/session')return json({token});
        if(route==='/api/status')return json({state:job.state,progress:job.progress,message:job.message,download:job.state==='complete'?'/api/download':null});
        if(route==='/api/download'&&job.state==='complete')return await send(job.output,true);
        throw fail('페이지를 찾을 수 없습니다.',404);
      }
      const provided=Buffer.from(String(req.headers['x-musicstep-token']||'')),expected=Buffer.from(token);
      if(provided.length!==expected.length||!timingSafeEqual(provided,expected))throw fail('화면을 새로고침한 뒤 다시 시도해주세요.',403);
      if(req.method==='POST'&&route==='/api/cancel'){
        if(!active||!['rendering','cancelling'].includes(job.state))throw fail('진행 중인 제작이 없습니다.',409);
        if(active.cancelRequested)return json({ok:true},202);
        const control=active;control.cancelRequested=true;
        job.state='cancelling';job.message='제작을 중단하고 있습니다.';
        try{await stopProcessTree(control.child);return json({ok:true},202);}
        catch(error){if(active===control){control.cancelRequested=false;job.state='rendering';job.message='취소에 실패했습니다. 다시 시도해주세요.';}throw fail(error.message,500);}
      }
      if(busy)throw fail('영상 제작 중입니다. 완료 후 다시 시도해주세요.',409);
      const kind=route.startsWith('/api/upload/')?route.slice('/api/upload/'.length):null;
      if(req.method==='PUT'&&kinds[kind]){
        const settings=kinds[kind];
        const filename=decodeURIComponent(String(req.headers['x-filename']||''));
        const extension=path.extname(filename).toLowerCase();
        if(!settings.extensions.includes(extension))throw fail('지원하지 않는 파일 형식입니다.');
        if(Number(req.headers['content-length'])>settings.limit)throw fail('파일 크기 제한을 초과했습니다.',413);
        await prepareProject(root);
        const uploadDir=path.join(root,'.musicstep','uploads');await mkdir(uploadDir,{recursive:true});
        const destination=path.join(uploadDir,randomUUID()+extension);let size=0;
        const limiter=new Transform({transform(chunk,_encoding,callback){size+=chunk.length;callback(size>settings.limit?fail('파일 크기 제한을 초과했습니다.',413):null,chunk);}});
        await pipeline(req,limiter,createWriteStream(destination,{flags:'wx'}));
        if(!size){await unlink(destination).catch(()=>{});throw fail('빈 파일은 사용할 수 없습니다.');}
        const previousUpload=uploads.get(kind);
        uploads.set(kind,{file:destination,extension,title:outputName(path.basename(filename,extension)).replace(/_lyric-video\.mp4$/,'')});
        if(previousUpload&&previousUpload.file!==destination)unlink(previousUpload.file).catch(()=>{});
        return json({ok:true});
      }
      if(req.method==='POST'&&route==='/api/render'){
        if(!['audio','srt'].every(key=>uploads.has(key)))throw fail('음원과 SRT 가사를 선택해주세요. 커버는 생략할 수 있습니다.');
        let theme,font,aspect,customTitle='';
        try{
          theme=getTheme(String(req.headers['x-musicstep-theme']||'midnight')).id;
          font=getFont(String(req.headers['x-musicstep-font']||'pretendard')).id;
          aspect=getVideoFormat(String(req.headers['x-musicstep-aspect']||'landscape')).id;
          if(req.headers['x-musicstep-title']){customTitle=decodeURIComponent(String(req.headers['x-musicstep-title'])).replace(/[\r\n\t]+/g,' ').trim().slice(0,120);}
        }catch{throw fail('지원하지 않는 디자인, 글꼴, 화면 비율 또는 제목 형식입니다.');}
        busy=true;
        try{
          await prepareProject(root);
          const id=randomUUID(),jobDir=path.join(root,'.musicstep','ui',id),input=path.join(jobDir,'input');await mkdir(input,{recursive:true});
          const defaultCover={file:path.join(root,'samples','demo','cover.png'),extension:'.png'};
          for(const key of ['audio','cover','srt']){const item=key==='cover'&&(req.headers['x-use-default-cover']==='1'||!uploads.has('cover'))?defaultCover:uploads.get(key);await copyFile(item.file,path.join(input,(key==='audio'?item.title:key)+item.extension));}
          if(req.headers['x-use-background']==='1'&&uploads.has('background')){const item=uploads.get('background');await copyFile(item.file,path.join(jobDir,'background'+item.extension));}
          await writeFile(path.join(jobDir,'config.json'),JSON.stringify({theme,font,aspect,title:customTitle||null,background:req.headers['x-use-background']==='1'&&uploads.has('background')?'background'+uploads.get('background').extension:null}));
          job={state:'rendering',progress:0,message:'입력을 확인하고 영상을 준비하고 있습니다.'};
          const child=spawn(process.execPath,[path.join(root,'scripts','make-video.mjs'),'--job',id],{cwd:root,shell:false,windowsHide:true,detached:process.platform!=='win32',stdio:['ignore','pipe','pipe']});
          const control={child,id,cancelRequested:false};active=control;
          let logs='',buffer='';
          const append=chunk=>{const value=String(chunk);logs=(logs+value).slice(-12000);buffer+=value;const lines=buffer.split(/\r?\n/);buffer=lines.pop();for(const line of lines){const match=line.match(/영상 만드는 중 · (\d+)%/);if(match&&!control.cancelRequested){job.progress=Number(match[1]);job.message=`영상을 만들고 있습니다 · ${match[1]}%`;}}};
          child.stdout.on('data',append);child.stderr.on('data',append);
          child.once('error',()=>{rm(jobDir,{recursive:true,force:true}).catch(()=>{});busy=false;job={state:'error',progress:0,message:'제작 프로세스를 시작하지 못했습니다.'};});
          child.once('close',async code=>{
            try{
              if(control.cancelRequested&&code!==0){
                await releaseCancelledLock(root,child.pid,path.join(root,'.musicstep','runs','ui-'+id));
                job={state:'cancelled',progress:0,message:'제작을 취소했습니다. 선택한 파일은 그대로 유지됩니다.'};return;
              }
              if(code!==0)throw new Error(logs.split(/\r?\n/).filter(line=>line&&!line.startsWith('제작 기록:')).slice(-4).join(' '));
              const result=JSON.parse(await readFile(path.join(root,'.musicstep','runs','ui-'+id,'result.json'),'utf8'));
              const relative=path.relative(path.join(root,'output'),result.output);
              if(relative.startsWith('..')||path.isAbsolute(relative))throw new Error('출력 경로를 확인할 수 없습니다.');
              await stat(result.output);job={state:'complete',progress:100,message:'영상이 완성됐습니다. MP4를 저장하세요.',output:result.output};
            }catch(error){job={state:'error',progress:0,message:error.message||'영상 제작에 실패했습니다.'};}
            finally{rm(jobDir,{recursive:true,force:true}).catch(()=>{});if(active===control)active=null;busy=false;}
          });
          return json({ok:true},202);
        }catch(error){busy=false;throw error;}
      }
      throw fail('지원하지 않는 요청입니다.',404);
    }catch(error){if(!res.headersSent)json({error:error.status?error.message:'처리 중 오류가 발생했습니다. 입력 파일과 실행 환경을 확인해주세요.'},error.status||500);else res.destroy();}
  });
  server.requestTimeout=120000;server.headersTimeout=15000;
  server.shutdown=async()=>{
    if(active){
      const control=active;control.cancelRequested=true;
      job.state='cancelling';
      await stopProcessTree(control.child);
      // The existing worker close handler releases only this job's lock.
      for(let i=0;busy&&i<200;i++)await new Promise(resolve=>setTimeout(resolve,100));
      if(busy)throw new Error('제작 종료를 기다리고 있습니다.');
    }
    server.closeAllConnections();
    if(server.listening)await new Promise(resolve=>server.close(resolve));
  };
  return server;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  await prepareProject(root);
  const port=Number(process.env.MUSICSTEP_PORT||18650);
  if(!Number.isInteger(port)||(port!==0&&port<1024)||port>65535)throw new Error('잘못된 포트입니다.');
  const server=createUiServer();
  server.listen(port,'127.0.0.1',()=>console.log(`리릭 뮤직 화면: http://127.0.0.1:${server.address().port}`));
  if(process.env.MUSICSTEP_DESKTOP==='1'){
    let closing=false;
    const shutdown=async()=>{if(closing)return;closing=true;try{await server.shutdown();process.stdin.destroy();}catch(error){console.error(error.message);closing=false;}};
    process.stdin.setEncoding('utf8');
    process.stdin.on('data',value=>{if(value.trim()==='quit')shutdown();});
    process.stdin.on('end',shutdown);
  }
}
