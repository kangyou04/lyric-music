import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,symlink,rm,readFile,lstat} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {scanInput,decodeSrt,normalizedSrt} from '../scripts/workflow.mjs';
import {parseSrt} from '../scripts/parse-srt.mjs';
import {outputName} from '../scripts/output-name.mjs';
import {checkEnvironment} from '../scripts/environment.mjs';
import {assertProjectPaths} from '../scripts/project-paths.mjs';
import {resolveMediaTool,browserExecutable} from '../scripts/runtime-tools.mjs';
import {publishVideo} from '../scripts/publish-video.mjs';
const withFolder=async fn=>{const dir=await mkdtemp(path.join(os.tmpdir(),'musicstep-test-'));try{await fn(dir);}finally{await rm(dir,{recursive:true,force:true});}};
const populate=async dir=>{await Promise.all(['한글 & $(명령).mp3','cover.png','lyrics.srt'].map(name=>writeFile(path.join(dir,name),'data')));};

test('missing dependencies stop without starting npm or creating node_modules',()=>withFolder(async dir=>{
  await mkdir(path.join(dir,'src'));
  await writeFile(path.join(dir,'package.json'),JSON.stringify({dependencies:{remotion:'4.0.538'}}));
  await writeFile(path.join(dir,'package-lock.json'),'{}');
  await writeFile(path.join(dir,'src/index.tsx'),'');
  await assert.rejects(checkEnvironment(dir),/자동 설치는 하지 않습니다/);
  await assert.rejects(lstat(path.join(dir,'node_modules')),{code:'ENOENT'});
}));
test('input requires exactly one file of each supported kind',()=>withFolder(async dir=>{
  await assert.rejects(scanInput(dir),/음원 파일을 찾을 수 없습니다/);
  await populate(dir);
  const input=await scanInput(dir);
  assert.equal(input.title,'한글 & $(명령)');
  await writeFile(path.join(dir,'another.wav'),'data');
  await assert.rejects(scanInput(dir),/음원 파일이 2개/);
}));
test('linked input files are rejected',()=>withFolder(async dir=>{
  await populate(dir);
  await rm(path.join(dir,'lyrics.srt'));
  // Directory junction needs no Developer Mode on Windows; scan rejects all links.
  const outside=path.join(dir,'outside');await mkdir(outside);
  await symlink(outside,path.join(dir,'lyrics.srt'),process.platform==='win32'?'junction':'dir');
  await assert.rejects(scanInput(dir),/연결 파일/);
}));
test('missing optional cover uses the explicit built-in fallback',()=>withFolder(async dir=>{
  await writeFile(path.join(dir,'song.mp3'),'data');await writeFile(path.join(dir,'lyrics.srt'),'data');
  const fallback=path.join(dir,'default.png');const input=await scanInput(dir,{defaultCover:fallback});
  assert.equal(input.cover,fallback);assert.equal(input.title,'song');
}));
test('output junction cannot redirect rendering outside the project',()=>withFolder(async dir=>{
  const outside=path.join(dir,'outside');await mkdir(outside);
  await symlink(outside,path.join(dir,'output'),process.platform==='win32'?'junction':'dir');
  await assert.rejects(assertProjectPaths(dir),/연결 경로/);
}));
test('nested linked asset is rejected before copying user media',()=>withFolder(async dir=>{
  await mkdir(path.join(dir,'public','assets'),{recursive:true});
  const outside=path.join(dir,'outside');await mkdir(outside);
  await symlink(outside,path.join(dir,'public','assets','cover.png'),process.platform==='win32'?'junction':'dir');
  await assert.rejects(assertProjectPaths(dir),/연결 경로/);
}));
test('output filename cannot escape the output directory',()=>{
  for(const title of ['../../outside','C:\\Windows\\temp','한글 & $(명령)','x'.repeat(300)]){
    const name=outputName(title);assert.equal(path.basename(name),name);assert.ok(Buffer.byteLength(name)<220);
  }
});
test('malicious-looking SRT stays literal; invalid timing is rejected',()=>{
  const value='1\n00:00:00,000 --> 00:00:01,000\n<script>alert(1)</script> $(명령)';
  assert.equal(parseSrt(value,2)[0].text,'<script>alert(1)</script> $(명령)');
  assert.throws(()=>parseSrt(value,0.5),/초과/);
  assert.throws(()=>parseSrt(value+'\n\n2\n00:00:00,500 --> 00:00:01,500\n겹침',2),/겹치는/);
  const relaxed=parseSrt('1\n0:00:00,000 --> 0:00:01,000\n첫 줄\n\n2\n0:00:00,970 --> 0:00:02,000\n둘째 줄',3);
  assert.equal(relaxed.length,2);assert.equal(relaxed[1].start,1);
});
test('UTF-16 Korean subtitle is decoded and normalized without executing content',()=>{
  const value='1\n00:00:00,000 --> 00:00:01,000\n안녕하세요';
  const decoded=decodeSrt(Buffer.concat([Buffer.from([0xff,0xfe]),Buffer.from(value,'utf16le')]));
  assert.match(normalizedSrt(parseSrt(decoded,2)),/안녕하세요/);
});
test('relative tool and browser paths are rejected',()=>{
  assert.throws(()=>resolveMediaTool('ffmpeg',{MUSICSTEP_FFMPEG:'./ffmpeg.exe'}),/자동 다운로드/);
  assert.throws(()=>resolveMediaTool('ffmpeg',{PATH:'.;relative'}),/자동 다운로드/);
  assert.throws(()=>browserExecutable({MUSICSTEP_BROWSER:'./chrome.exe'}),/자동 다운로드/);
});
test('previous output is preserved before publishing a replacement',()=>withFolder(async dir=>{
  const output=path.join(dir,'output.mp4'),temporary=path.join(dir,'new.mp4'),backup=path.join(dir,'previous');
  await writeFile(output,'old-video');await writeFile(temporary,'new-video');
  await publishVideo(temporary,output,backup);
  assert.equal(await readFile(output,'utf8'),'new-video');
  assert.equal(await readFile(path.join(backup,'output.mp4'),'utf8'),'old-video');
}));
