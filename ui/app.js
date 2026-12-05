import {parseSrt} from '/parse-srt.mjs';
import {THEMES,getTheme} from '/themes.mjs';
import {createLyricLayout} from '/lyric-layout.mjs';
import {FONTS,getFont} from '/fonts.mjs';
import {VIDEO_FORMATS,getVideoFormat} from '/video-format.mjs';
const $=id=>document.getElementById(id);
const files={audio:null,cover:null,srt:null,background:null};let cues=[],audioUrl,coverUrl,backgroundUrl,rendering=false,token,currentRun=null,cancelling=false,selectedTheme='midnight',selectedFont='pretendard',selectedAspect='landscape',fontLoading=false;
const audio=$('audio'),status=$('status'),titleInput=$('title-input'),colorModeBtn=$('color-mode');
function applyColorMode(mode,{persist=false}={}){
  const dark=mode==='dark';
  document.documentElement.dataset.colorMode=dark?'dark':'light';
  if(colorModeBtn){colorModeBtn.setAttribute('aria-pressed',String(dark));colorModeBtn.textContent=dark?'라이트 모드':'다크 모드';}
  if(persist){try{localStorage.setItem('lyric-music-color-mode',dark?'dark':'light');}catch{}}
}
{
  let saved=null;try{saved=localStorage.getItem('lyric-music-color-mode');}catch{}
  const initial=saved==='dark'||saved==='light'?saved:(window.matchMedia?.('(prefers-color-scheme: dark)').matches?'dark':'light');
  applyColorMode(initial);
  colorModeBtn?.addEventListener('click',()=>applyColorMode(document.documentElement.dataset.colorMode==='dark'?'light':'dark',{persist:true}));
}
const stamp=value=>`${Math.floor(value/60).toString().padStart(2,'0')}:${Math.floor(value%60).toString().padStart(2,'0')}`;
const message=(text,error=false)=>{status.textContent=text;$('status-box').classList.toggle('error',error);};
const ready=()=>{$('render').disabled=rendering||fontLoading||!files.audio||!files.srt;$('cancel').hidden=!rendering;$('cancel').disabled=cancelling;for(const kind of Object.keys(files))$(kind+'-file').disabled=rendering;$('background-change').disabled=rendering;$('background-clear').disabled=rendering;$('font-select').disabled=rendering||fontLoading;if(titleInput)titleInput.disabled=rendering;document.querySelectorAll('.theme-card,.aspect-button').forEach(button=>button.disabled=rendering);};
async function cancelServer(){
  token??=(await (await fetch('/api/session')).json()).token;
  const response=await fetch('/api/cancel',{method:'POST',headers:{'X-MusicStep-Token':token}});
  if(!response.ok)throw new Error((await response.json()).error);
}
$('cancel').addEventListener('click',async()=>{
  cancelling=true;ready();message('제작을 중단하고 있습니다.');
  try{
    if(currentRun&&!currentRun.started){currentRun.cancelRequested=true;if(!currentRun.starting)currentRun.controller.abort();return;}
    await cancelServer();poll();
  }catch(error){cancelling=false;ready();message(error.message,true);poll();}
});
const bars=Array.from({length:42},()=>{const bar=document.createElement('i');bar.style.height='8%';$('preview').querySelector('.visualizer').append(bar);return bar;});
let audioContext,analyser,frequencyData,animationFrame,mediaSource;
async function prepareVisualizer(){
  if(!audioContext){
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context)throw new Error('이 브라우저는 실시간 오디오 분석을 지원하지 않습니다.');
    audioContext=new Context();analyser=audioContext.createAnalyser();analyser.fftSize=2048;analyser.smoothingTimeConstant=.65;
    mediaSource=audioContext.createMediaElementSource(audio);mediaSource.connect(analyser);analyser.connect(audioContext.destination);frequencyData=new Uint8Array(analyser.frequencyBinCount);
    audioContext.addEventListener('statechange',()=>{$('preview').dataset.audioContext=audioContext.state;});
  }
  if(audioContext.state==='suspended')await audioContext.resume();
  $('preview').dataset.audioContext=audioContext.state;
}
function drawSpectrum(){
  if(!analyser||audio.paused)return;
  analyser.getByteFrequencyData(frequencyData);
  $('preview').dataset.audioTime=String(audio.currentTime);
  const step=audioContext.sampleRate/analyser.fftSize;
  bars.forEach((bar,i)=>{
    const center=45*(14000/45)**(i/(bars.length-1));
    let energy=0;
    const bin=Math.max(0,Math.min(frequencyData.length-1,Math.round(center/step)));
    for(let k=Math.max(0,bin-1);k<=Math.min(frequencyData.length-1,bin+1);k++)energy=Math.max(energy,frequencyData[k]/255);
    bar.style.height=`${8+92*energy**1.5}%`;
  });
  animationFrame=requestAnimationFrame(drawSpectrum);
}
function applyTheme(id){
  const theme=getTheme(id);selectedTheme=id;$('preview').classList.remove('custom-background');const preview=$('preview');preview.dataset.theme=id;
  for(const [name,value] of Object.entries({ink:theme.foreground,muted:theme.muted,accent:theme.accent,'accent-soft':theme.accentSoft,'theme-background':theme.gradient}))preview.style.setProperty('--'+name,value);
  document.querySelectorAll('.theme-card').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.theme===id&&button.id!=='custom-background')));
}
for(const [index,theme] of THEMES.entries()){
  const button=document.createElement('button');button.type='button';button.className='theme-card';button.dataset.theme=theme.id;button.setAttribute('aria-label',theme.name);
  const thumbnail=document.createElement('span');thumbnail.className='theme-thumbnail';thumbnail.dataset.artwork=theme.artwork;thumbnail.style.background=theme.gradient;thumbnail.style.setProperty('--thumb-ink',theme.foreground);thumbnail.style.setProperty('--thumb-accent',theme.accent);
  const art=document.createElement('span');art.className='thumb-art';const disc=document.createElement('span');disc.className='thumb-disc';const lines=document.createElement('span');lines.className='thumb-lines';for(let i=0;i<3;i++)lines.append(document.createElement('i'));thumbnail.append(disc,art,lines);
  const details=document.createElement('span');details.className='theme-details';const name=document.createElement('strong');name.textContent=theme.name;const description=document.createElement('small');description.textContent=theme.description;const number=document.createElement('span');number.className='theme-number';number.textContent=String(index+1).padStart(2,'0');details.append(name,description,number);button.append(thumbnail,details);button.addEventListener('click',()=>applyTheme(theme.id));$('theme-list').append(button);
}
const custom=document.createElement('button');custom.type='button';custom.id='custom-background';custom.className='theme-card';custom.innerHTML='<span class="theme-thumbnail custom-thumbnail">＋</span><span class="theme-details"><strong>내 배경</strong></span>';custom.setAttribute('aria-pressed','false');custom.addEventListener('click',()=>$('background-file').click());$('theme-list').append(custom);
$('background-change').addEventListener('click',()=>$('background-file').click());
$('background-clear').addEventListener('click',()=>{files.background=null;if(backgroundUrl)URL.revokeObjectURL(backgroundUrl);backgroundUrl=null;$('preview').style.removeProperty('--custom-background');$('preview').classList.remove('custom-background');$('background-clear').hidden=true;$('background-label').textContent='JPG · PNG / 최대 20MB';custom.setAttribute('aria-pressed','false');$('background-file').value='';applyTheme(selectedTheme);
function applyAspect(id){
  const format=getVideoFormat(id);selectedAspect=format.id;
  $('preview').classList.toggle('portrait',format.id==='portrait');
  $('preview').dataset.aspect=format.id;
  $('output-spec').textContent=format.label;
  document.querySelectorAll('.aspect-button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.aspect===format.id)));
  updateLyrics();
}
for(const format of VIDEO_FORMATS){
  const button=document.createElement('button');button.type='button';button.className='aspect-button';button.dataset.aspect=format.id;button.textContent=format.name;
  button.addEventListener('click',()=>applyAspect(format.id));$('aspect-toggle').append(button);
}
if(titleInput){
  titleInput.addEventListener('input',()=>{
    const value=titleInput.value.trim();
    $('track-title').textContent=value||(files.audio?files.audio.name.replace(/\.[^.]+$/,''):'당신의 음악이 시작될 자리');
  });
}});
applyTheme(selectedTheme);
function applyAspect(id){
  const format=getVideoFormat(id);selectedAspect=format.id;
  $('preview').classList.toggle('portrait',format.id==='portrait');
  $('preview').dataset.aspect=format.id;
  $('output-spec').textContent=format.label;
  document.querySelectorAll('.aspect-button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.aspect===format.id)));
  updateLyrics();
}
for(const format of VIDEO_FORMATS){
  const button=document.createElement('button');button.type='button';button.className='aspect-button';button.dataset.aspect=format.id;button.textContent=format.name;
  button.addEventListener('click',()=>applyAspect(format.id));$('aspect-toggle').append(button);
}
if(titleInput){
  titleInput.addEventListener('input',()=>{
    const value=titleInput.value.trim();
    $('track-title').textContent=value||(files.audio?files.audio.name.replace(/\.[^.]+$/,''):'당신의 음악이 시작될 자리');
  });
}
const lyricLayouts=new Map(),measureContext=document.createElement('canvas').getContext('2d');
function lyricLayout(text){const choice=getFont(selectedFont),key=selectedFont+':'+text;if(!lyricLayouts.has(key))lyricLayouts.set(key,createLyricLayout(text,(value,size,weight)=>{measureContext.font=`${choice.activeWeight===400?400:weight} ${size}px ${choice.family}`;return measureContext.measureText(value).width;}));return lyricLayouts.get(key);}
const loadedFonts=new Map();
for(const choice of FONTS){const option=document.createElement('option');option.value=choice.id;option.textContent=choice.name;$('font-select').append(option);}
async function selectFont(id){
  const choice=getFont(id);fontLoading=true;ready();
  try{
    if(!loadedFonts.has(id))loadedFonts.set(id,Promise.all(choice.faces.map(async source=>{const face=await new FontFace(choice.family,`url(/${source.asset})`,{weight:source.weight}).load();document.fonts.add(face);})));
    await loadedFonts.get(id);selectedFont=id;$('lyrics-preview').style.fontFamily=choice.family;$('font-sample').style.fontFamily=choice.family;lyricLayouts.clear();updateLyrics();
  }catch{loadedFonts.delete(id);$('font-select').value=selectedFont;message('글꼴을 불러오지 못했습니다. 다시 선택해주세요.',true);}
  finally{fontLoading=false;ready();}
}
$('font-select').addEventListener('change',()=>selectFont($('font-select').value));
document.fonts.ready.then(()=>{lyricLayouts.clear();updateLyrics();});
async function select(kind,file){
  if(!file||rendering)return;
  const settings={audio:{ext:/\.(mp3|wav)$/i,limit:256},cover:{ext:/\.(jpe?g|png)$/i,limit:20},srt:{ext:/\.srt$/i,limit:2},background:{ext:/\.(jpe?g|png)$/i,limit:20}}[kind];
  if(!settings.ext.test(file.name)||!file.size||file.size>settings.limit*1024*1024){if(kind!=='background')files[kind]=null;ready();message(`파일 형식 또는 크기를 확인해주세요. 최대 ${settings.limit}MB입니다.`,true);return;}
  try{
    if(kind==='audio'){
      audio.pause();if(audioUrl)URL.revokeObjectURL(audioUrl);audioUrl=URL.createObjectURL(file);audio.src=audioUrl;
      const defaultTitle=file.name.replace(/\.[^.]+$/,'');
      if(titleInput)titleInput.value=defaultTitle;
      $('track-title').textContent=defaultTitle;$('track-subtitle').textContent='재생 버튼으로 음악을 들어보세요';$('audio-label').textContent=file.name;$('play').disabled=false;
     }else if(kind==='background'){
      const bitmap=await createImageBitmap(file);bitmap.close();
      if(backgroundUrl)URL.revokeObjectURL(backgroundUrl);backgroundUrl=URL.createObjectURL(file);
      $('preview').style.setProperty('--custom-background',`url("${backgroundUrl}")`);$('preview').classList.add('custom-background');document.querySelectorAll('.theme-card').forEach(button=>button.setAttribute('aria-pressed',String(button===custom)));$('background-label').textContent=file.name;$('background-clear').hidden=false;
    }else if(kind==='cover'){
      if(coverUrl)URL.revokeObjectURL(coverUrl);coverUrl=URL.createObjectURL(file);
      $('cover-preview').style.backgroundImage=`url("${coverUrl}")`;$('cover-preview').replaceChildren();$('cover-label').textContent=file.name;
    }else{
      const data=new Uint8Array(await file.arrayBuffer());const encoding=data[0]===255&&data[1]===254?'utf-16le':data[0]===254&&data[1]===255?'utf-16be':'utf-8';
      cues=parseSrt(new TextDecoder(encoding,{fatal:true}).decode(data));$('srt-label').textContent=`${file.name} · ${cues.length}구간`;
    }
    files[kind]=file;$('download').hidden=true;ready();updateLyrics();
    message(files.audio&&files.srt?'준비됐습니다. 커버를 생략하면 기본 이미지로 MP4를 제작합니다.':'음원을 재생해보고 SRT 가사를 추가해주세요. 커버는 선택 사항입니다.');
  }catch(error){if(kind!=='background')files[kind]=null;ready();message(error.message,true);}
}
function updateLyrics(){
  if(!cues.length)return;
  const now=Number.isFinite(audio.currentTime)?audio.currentTime:0;
  const activeIndex=cues.findIndex(cue=>now>=cue.start&&now<=cue.end);
  const current=activeIndex!==-1?activeIndex:Math.max(0,cues.findLastIndex(cue=>cue.start<=now));
  const isBreak=activeIndex===-1;
  const rows=[cues[current-1]?.text||'',cues[current].text,cues[current+1]?.text||''];
  const baseWidth=selectedAspect==='portrait'?1080:1920;
  const container=$('lyrics-preview');container.replaceChildren();
  rows.forEach((text,i)=>{const active=i===1&&!isBreak;const p=document.createElement('p');p.className=active?'active':'faded';p.style.fontWeight=active?String(getFont(selectedFont).activeWeight):'400';if(text){try{const layout=lyricLayout(text);p.style.fontSize=`${(active?layout.activeSize:layout.restingSize)/baseWidth*100}cqw`;p.textContent=layout.lines.join('\n');}catch{p.textContent=text;}}container.append(p);});
}
applyAspect(selectedAspect);
for(const kind of Object.keys(files))$(kind+'-file').addEventListener('change',event=>select(kind,event.target.files[0]));
function updatePlayback(){
  const time=Number.isFinite(audio.currentTime)?audio.currentTime:0,percent=audio.duration?time/audio.duration*100:0;
  $('elapsed').textContent=stamp(time);$('timeline-fill').style.width=`${percent}%`;$('seek-thumb').style.left=`${percent}%`;$('seek').value=String(time);$('seek').setAttribute('aria-valuetext',`${stamp(time)} / ${stamp(audio.duration||0)}`);updateLyrics();
}
function seekTo(time){if(!Number.isFinite(audio.duration))return;audio.currentTime=Math.max(0,Math.min(audio.duration,time));updatePlayback();}
audio.addEventListener('loadedmetadata',()=>{$('duration').textContent=stamp(audio.duration);$('seek').max=String(audio.duration);$('seek').disabled=false;$('back5').disabled=false;$('forward5').disabled=false;updatePlayback();if(cues.some(cue=>cue.end>audio.duration+.001))message('SRT 가사가 음원 길이를 초과합니다. 가사 시간을 확인해주세요.',true);});
audio.addEventListener('timeupdate',updatePlayback);
audio.addEventListener('seeked',updatePlayback);
$('seek').addEventListener('input',event=>seekTo(Number(event.target.value)));
$('back5').addEventListener('click',()=>seekTo(audio.currentTime-5));
$('forward5').addEventListener('click',()=>seekTo(audio.currentTime+5));
audio.addEventListener('play',()=>{$('preview').classList.add('playing');$('play').textContent='Ⅱ';$('play').setAttribute('aria-label','음원 일시정지');cancelAnimationFrame(animationFrame);drawSpectrum();});
audio.addEventListener('pause',()=>{$('preview').classList.remove('playing');$('play').textContent='▶';$('play').setAttribute('aria-label','음원 재생');cancelAnimationFrame(animationFrame);bars.forEach(bar=>bar.style.height='8%');});
audio.addEventListener('error',()=>message('이 음원은 브라우저에서 재생할 수 없습니다. 정상 MP3 또는 WAV를 선택해주세요.',true));
$('play').addEventListener('click',async()=>{if(!audio.paused){audio.pause();return;}try{await prepareVisualizer();await audio.play();}catch(error){message(error.message,true);}});
const zone=$('drop-zone');zone.addEventListener('dragover',event=>{event.preventDefault();zone.classList.add('dragover');});zone.addEventListener('dragleave',()=>zone.classList.remove('dragover'));zone.addEventListener('drop',event=>{event.preventDefault();zone.classList.remove('dragover');select('audio',event.dataTransfer.files[0]);});
async function poll(){
  try{const response=await fetch('/api/status');const value=await response.json();
    if(value.state==='rendering'||value.state==='cancelling'){rendering=true;cancelling=value.state==='cancelling';ready();$('progress').hidden=false;$('progress').value=value.progress;message(value.message);setTimeout(poll,1000);}
    else if(['complete','error','cancelled'].includes(value.state)){rendering=false;cancelling=false;currentRun=null;ready();$('render').innerHTML='영상 만들기 <span>↗</span>';$('progress').hidden=true;message(value.message,value.state==='error');$('download').hidden=value.state!=='complete';}
  }catch{rendering=false;ready();message('화면 서버와 연결이 끊겼습니다. 앱을 다시 실행한 뒤 새로고침해주세요.',true);}
}
$('render').addEventListener('click',async()=>{
  const run={controller:new AbortController(),started:false,starting:false,cancelRequested:false};currentRun=run;
  rendering=true;cancelling=false;ready();audio.pause();$('download').hidden=true;$('render').textContent='제작 중…';message('이 PC의 작업 폴더로 파일을 준비하고 있습니다.');
  try{
    token??=(await (await fetch('/api/session')).json()).token;
    for(const kind of ['audio','cover','srt','background']){
      if(!files[kind])continue;
      const response=await fetch('/api/upload/'+kind,{method:'PUT',headers:{'X-MusicStep-Token':token,'X-Filename':encodeURIComponent(files[kind].name),'Content-Type':'application/octet-stream'},body:files[kind],signal:run.controller.signal});
      if(!response.ok)throw new Error((await response.json()).error);
    }
    if(run.cancelRequested)throw new DOMException('취소','AbortError');
    run.starting=true;
    const customTitle=titleInput?titleInput.value.trim():'';
    const headers={'X-MusicStep-Token':token,'X-MusicStep-Theme':selectedTheme,'X-MusicStep-Font':selectedFont,'X-MusicStep-Aspect':selectedAspect,'X-Use-Default-Cover':files.cover?'0':'1','X-Use-Background':files.background&&$('preview').classList.contains('custom-background')?'1':'0'};
    if(customTitle)headers['X-MusicStep-Title']=encodeURIComponent(customTitle);
    const response=await fetch('/api/render',{method:'POST',headers});if(!response.ok)throw new Error((await response.json()).error);
    run.started=true;
    if(run.cancelRequested)await cancelServer();
    poll();
  }catch(error){rendering=false;cancelling=false;currentRun=null;ready();$('render').textContent='영상 만들기 ↗';message(run.cancelRequested?'제작을 취소했습니다. 선택한 파일은 그대로 유지됩니다.':error.message,!run.cancelRequested);}
});
fetch('/api/status').then(response=>response.json()).then(value=>{if(value.state==='rendering'||value.state==='cancelling'){rendering=true;ready();poll();}}).catch(()=>{});
const SHARE_URL='https://github.com/kangyou04/lyric-music';
const SHARE_TITLE='리릭 뮤직 · MP3와 SRT로 만드는 무료 로컬 리릭비디오 제작기';
const shareFeedback=$('share-feedback');
let shareTimer;
function showShareFeedback(text){
  if(!shareFeedback)return;
  shareFeedback.textContent=text;
  clearTimeout(shareTimer);
  shareTimer=setTimeout(()=>{shareFeedback.textContent='';},2800);
}
async function copyShareLink(){
  try{
    if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(SHARE_URL);}
    else{const area=document.createElement('textarea');area.value=SHARE_URL;area.style.position='fixed';area.style.opacity='0';document.body.append(area);area.select();document.execCommand('copy');area.remove();}
    showShareFeedback('배포 링크를 복사했습니다.');
  }catch{showShareFeedback('링크 복사에 실패했습니다. 주소창에서 직접 복사해주세요.');}
}
$('share-actions')?.addEventListener('click',async event=>{
  const button=event.target.closest('button[data-share]');
  if(!button)return;
  const target=button.dataset.share;
  const u=encodeURIComponent(SHARE_URL),t=encodeURIComponent(SHARE_TITLE);
  if(target==='copy'){await copyShareLink();return;}
  if(target==='native'){
    if(navigator.share){try{await navigator.share({title:SHARE_TITLE,text:SHARE_TITLE,url:SHARE_URL});showShareFeedback('공유 창을 열었습니다.');return;}catch{return;}}
    await copyShareLink();return;
  }
  const urls={
    x:`https://twitter.com/intent/tweet?text=${t}&url=${u}`,
    threads:`https://www.threads.net/intent/post?text=${encodeURIComponent(SHARE_TITLE+' '+SHARE_URL)}`,
    line:`https://social-plugins.line.me/lineit/share?url=${u}`,
    naver:`https://share.naver.com/web/shareView?url=${u}&title=${t}`,
    facebook:`https://www.facebook.com/sharer/sharer.php?u=${u}`
  };
  if(urls[target]){window.open(urls[target],'_blank','noopener,noreferrer');showShareFeedback(`${button.textContent} 공유 창을 열었습니다.`);}
});
