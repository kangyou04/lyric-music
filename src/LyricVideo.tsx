import React, {useEffect, useState, useMemo} from 'react';
import {AbsoluteFill, Html5Audio, Img, staticFile, useCurrentFrame, useVideoConfig, delayRender, continueRender, cancelRender} from 'remotion';
import {AudioVisualizer} from './AudioVisualizer';
import type {Cue, VideoProps} from './types';
import {createLyricLayout, LYRIC_WIDTH} from './lyric-layout.mjs';
import {buildLyricTimeline, lyricState, lyricSlot, playbackMotion} from './motion.mjs';
import {getTheme,type Theme} from './themes.mjs';
import {getFont,type FontChoice} from './fonts.mjs';
const font = 'MusicStep, sans-serif';
const clock = (s:number) => `${Math.floor(s/60).toString().padStart(2,'0')}:${Math.floor(s%60).toString().padStart(2,'0')}`;
const fitCache = new Map<string, number>();
function fit(text:string, max:number, width:number, height:number) {
  const key=JSON.stringify([text,max,width,height]);
  if(fitCache.has(key)) return fitCache.get(key)!;
  const measure=document.createElement('div');
  Object.assign(measure.style,{position:'absolute',visibility:'hidden',width:`${width}px`,fontFamily:font,fontWeight:'600',lineHeight:'1.4',whiteSpace:'pre-wrap',overflowWrap:'anywhere'});
  measure.textContent=text;document.body.appendChild(measure);
  try {
    for(let size=max;size>=16;size--) {
      measure.style.fontSize=`${size}px`;
      if(measure.getBoundingClientRect().height<=height) {fitCache.set(key,size);return size;}
    }
    throw new Error('한 가사 구간이 너무 깁니다. SRT 구간을 나누어주세요.');
  } finally {measure.remove();}
}
function portraitLyricSlot(offset:number) {
  const lower=Math.floor(offset),t=offset-lower;
  const slot=(n:number)=>({top:270+n*(n<0?142:162),height:n===0?164:132});
  const a=slot(lower),b=slot(lower+1);
  return {top:a.top+(b.top-a.top)*t,height:a.height+(b.height-a.height)*t};
}
function Lyrics({cues,time,theme,lyricFont,portrait=false}:{cues:Cue[];time:number;theme:Theme;lyricFont:FontChoice;portrait?:boolean}) {
  const timeline=useMemo(()=>buildLyricTimeline(cues),[cues]);
  const state=lyricState(timeline.events,time,timeline.initial);
  const layouts=useMemo(()=>{
    const context=document.createElement('canvas').getContext('2d')!;
    const measure=(text:string,size:number,weight:number)=>{
      context.font=`${lyricFont.activeWeight===400?400:weight} ${size}px ${lyricFont.family}`;
      return context.measureText(text).width;
    };
    return cues.map(cue=>createLyricLayout(cue.text,measure));
  },[cues,lyricFont]);
  const boxStyle=portrait
    ? {position:'absolute' as const,left:190,top:730,width:LYRIC_WIDTH,height:700,overflow:'hidden',textAlign:'center' as const,maskImage:'linear-gradient(transparent,black 8%,black 92%,transparent)'}
    : {position:'absolute' as const,left:1138,top:64,width:710,height:944,overflow:'hidden',maskImage:'linear-gradient(transparent,black 5%,black 95%,transparent)'};
  return <div style={boxStyle}>
    {cues.map((cue,index)=>{
      const offset=index-state.anchor;
      if(offset < (portrait ? -2.5 : -3) || offset > (portrait ? 2.5 : 3))return null;
      const emphasis=state.weights[index];
      const slot=portrait?portraitLyricSlot(offset):lyricSlot(offset);
      const {restingSize,activeSize,lines}=layouts[index];
      const size=restingSize+(activeSize-restingSize)*emphasis;
      return <div key={index} style={{position:'absolute',top:slot.top,width:LYRIC_WIDTH,height:slot.height,display:'flex',alignItems:'center',fontFamily:lyricFont.family,fontSize:size,lineHeight:1.4,fontWeight:400+(lyricFont.activeWeight-400)*emphasis,color:theme.foreground,opacity:.44+.56*emphasis,whiteSpace:'pre',textShadow:emphasis>0&&theme.artwork!=='paper'?`0 0 23px ${theme.accent}55`:undefined}}><div style={{width:'100%',flexShrink:0}}>{lines.join('\n')}</div></div>;
    })}
  </div>;
}
function Controls({accent='#f5b5d8'}:{accent?:string}){return <svg width="610" height="104" viewBox="0 0 610 104" fill="none" stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
  <path d="M34 44 C47 44 50 64 64 64 M34 64 C47 64 50 44 64 44 M59 39 L65 44 59 49 M59 59 L65 64 59 69"/>
  <path d="M157 40 V68 M180 40 L160 54 180 68 Z" fill="white"/>
  <circle cx="305" cy="54" r="44" stroke={accent}/><path d="M295 41 V67 M315 41 V67" strokeWidth="9"/>
  <path d="M453 40 V68 M430 40 L450 54 430 68 Z" fill="white"/>
  <path d="M548 61 V49 Q548 44 555 44 H577 L572 39 M577 44 L572 49 M579 52 V61 Q579 66 572 66 H550 L555 71 M550 66 L555 61"/>
</svg>}
export function LyricVideo({title,audio,cover,duration,cues,spectrum,theme:themeId='midnight',font:fontId='pretendard',background,aspect='landscape'}:VideoProps) {
  const baseTheme=getTheme(themeId);const theme=background?{...baseTheme,foreground:'#ffffff',muted:'#dddddd'}:baseTheme;
  const lyricFont=getFont(fontId);
  const portrait=aspect==='portrait';
  const frame=useCurrentFrame(),{fps}=useVideoConfig(); const motion=playbackMotion(frame,fps,duration); const time=motion.time;
  const [handle]=useState(()=>delayRender('글꼴 로딩')); const [ready,setReady]=useState(false);
  useEffect(()=>{
    const choices=lyricFont.id==='pretendard'?[lyricFont]:[getFont(),lyricFont];
    Promise.all(choices.flatMap(choice=>choice.faces.map(async source=>{const face=await new FontFace(choice.family,`url(${staticFile(source.asset)})`,{weight:source.weight}).load();document.fonts.add(face);}))).then(()=>{setReady(true);continueRender(handle);}).catch(cancelRender);
  },[handle,lyricFont]);
  if(!ready)return null;
  const image=staticFile(cover);
  const invertControls=!background&&theme.artwork==='paper';
  if(portrait){
    return <AbsoluteFill style={{fontFamily:font,background:theme.gradient,color:theme.foreground}}>
      <Html5Audio src={staticFile(audio)}/>
      {background&&<><Img src={staticFile(background)} style={{position:'absolute',width:'100%',height:'100%',objectFit:'cover'}}/><AbsoluteFill style={{background:'#0007'}}/></>}
      {!background&&theme.artwork==='vinyl'&&<Img src={image} style={{position:'absolute',width:'106%',height:'106%',left:'-3%',top:'-3%',objectFit:'cover',filter:'blur(24px) brightness(.55) saturate(.88)',transform:`translate(${motion.panX}px, ${motion.panY}px) scale(${motion.scale})`}}/>}
      {theme.artwork==='vinyl'&&<AbsoluteFill style={{background:'linear-gradient(0deg,rgba(5,4,9,.78),transparent 70%),radial-gradient(ellipse at center,transparent 25%,#08071166)'}}/>}
      {theme.artwork==='glass'&&<div style={{position:'absolute',left:90,top:80,width:900,height:630,borderRadius:42,border:'1px solid #ffffff2e',background:'linear-gradient(155deg,#ffffff14,#ffffff05)',backdropFilter:'blur(24px)',boxShadow:'0 24px 90px #0005, inset 0 1px 0 #ffffff2a'}}/>}
      {theme.artwork==='mono'&&<AbsoluteFill style={{backgroundImage:'linear-gradient(#ffffff08 1px,transparent 1px),linear-gradient(90deg,#ffffff08 1px,transparent 1px)',backgroundSize:'90px 90px'}}/>}
      {theme.artwork==='paper'&&<div style={{position:'absolute',left:0,right:0,top:58,textAlign:'center',fontSize:18,letterSpacing:7,color:theme.muted}}>MUSIC / PERSONAL COLLECTION</div>}
      {theme.artwork==='vinyl'&&<div style={{position:'absolute',left:430,top:136,width:420,height:420,borderRadius:'50%',background:'repeating-radial-gradient(circle,#121212 0px,#1b1b1b 2px,#080808 3px,#151515 4px)',boxShadow:'inset 0 0 0 3px #ffffff20,15px 15px 45px #0008'}}>
        <div style={{position:'absolute',inset:0,transform:`rotate(${motion.rotation}deg)`}}>
          <div style={{position:'absolute',inset:0,borderRadius:'50%',background:'conic-gradient(from 20deg,transparent,#ffffff22,transparent 25%,#000 48%,#ffffff18 65%,transparent 80%)'}}/>
          <Img src={image} style={{position:'absolute',left:134,top:134,width:152,height:152,borderRadius:'50%',objectFit:'cover'}}/><div style={{position:'absolute',left:202,top:202,width:16,height:16,borderRadius:'50%',background:'#171217'}}/>
        </div>
      </div>}
      <Img src={image} style={{position:'absolute',left:theme.artwork==='vinyl'?230:310,top:120,width:theme.artwork==='vinyl'?420:460,height:theme.artwork==='vinyl'?420:460,objectFit:'cover',borderRadius:theme.artwork==='round'?'50%':theme.artwork==='paper'?2:theme.artwork==='glass'?32:18,border:`2px solid ${theme.foreground}44`,filter:theme.artwork==='mono'?'grayscale(1)':undefined,boxShadow:theme.artwork==='paper'?'14px 18px 0 #ab957833':'0 12px 35px #0004'}}/>
      <div style={{position:'absolute',left:90,top:610,width:900,height:96,textAlign:'center',fontSize:fit(title,48,860,76),lineHeight:1.15,fontWeight:600,overflowWrap:'anywhere'}}>{title}</div>
      <Lyrics cues={cues} time={time} theme={theme} lyricFont={lyricFont} portrait/>
      <AudioVisualizer spectrum={spectrum} time={time} accent={theme.accent} foreground={theme.foreground} portrait/>
      <div style={{position:'absolute',left:140,top:1580,width:800,height:8,borderRadius:8,background:`${theme.foreground}44`}}><div style={{width:`${motion.progress*100}%`,height:8,borderRadius:8,background:theme.accent}}/><div style={{position:'absolute',left:`${motion.progress*100}%`,top:-6,width:20,height:20,borderRadius:'50%',background:theme.foreground,boxShadow:`0 0 16px ${theme.accent}88`}}/></div>
      <div style={{position:'absolute',left:140,top:1608,width:800,display:'flex',justifyContent:'space-between',fontSize:24}}><span>{clock(time)}</span><span>{clock(duration)}</span></div>
      <div style={{position:'absolute',left:235,top:1665,filter:invertControls?'invert(1)':undefined}}><Controls accent={invertControls?'#ffffff':theme.accent}/></div>
    </AbsoluteFill>;
  }
  return <AbsoluteFill style={{fontFamily:font,background:theme.gradient,color:theme.foreground}}>
    <Html5Audio src={staticFile(audio)}/>
    {background&&<><Img src={staticFile(background)} style={{position:'absolute',width:'100%',height:'100%',objectFit:'cover'}}/><AbsoluteFill style={{background:'#0007'}}/></>}
    {!background&&theme.artwork==='vinyl'&&<Img src={image} style={{position:'absolute',width:'106%',height:'106%',left:'-3%',top:'-3%',objectFit:'cover',filter:'blur(20px) brightness(.55) saturate(.88)',transform:`translate(${motion.panX}px, ${motion.panY}px) scale(${motion.scale})`}}/>}
    {theme.artwork==='vinyl'&&<AbsoluteFill style={{background:'linear-gradient(0deg,rgba(5,4,9,.76),transparent 70%),radial-gradient(ellipse at center,transparent 25%,#08071166)'}}/>}
    {theme.artwork==='glass'&&<div style={{position:'absolute',left:84,top:45,width:840,height:655,borderRadius:42,border:'1px solid #ffffff2e',background:'linear-gradient(155deg,#ffffff14,#ffffff05)',backdropFilter:'blur(24px)',boxShadow:'0 24px 90px #0005, inset 0 1px 0 #ffffff2a'}}/>}
    {theme.artwork==='mono'&&<AbsoluteFill style={{backgroundImage:'linear-gradient(#ffffff08 1px,transparent 1px),linear-gradient(90deg,#ffffff08 1px,transparent 1px)',backgroundSize:'90px 90px'}}/>}
    {theme.artwork==='paper'&&<div style={{position:'absolute',left:136,top:42,fontSize:18,letterSpacing:7,color:theme.muted}}>MUSIC / PERSONAL COLLECTION</div>}
    {theme.artwork==='vinyl'&&<div style={{position:'absolute',left:372,top:90,width:520,height:520,borderRadius:'50%',background:'repeating-radial-gradient(circle,#121212 0px,#1b1b1b 2px,#080808 3px,#151515 4px)',boxShadow:'inset 0 0 0 3px #ffffff20,15px 15px 45px #0008'}}>
      <div style={{position:'absolute',inset:0,transform:`rotate(${motion.rotation}deg)`}}>
      <div style={{position:'absolute',inset:0,borderRadius:'50%',background:'conic-gradient(from 20deg,transparent,#ffffff22,transparent 25%,#000 48%,#ffffff18 65%,transparent 80%)'}}/>
      <Img src={image} style={{position:'absolute',left:167,top:167,width:186,height:186,borderRadius:'50%',objectFit:'cover'}}/><div style={{position:'absolute',left:251,top:251,width:18,height:18,borderRadius:'50%',background:'#171217'}}/>
      </div>
    </div>}
    <Img src={image} style={{position:'absolute',left:theme.artwork==='round'?190:128,top:76,width:theme.artwork==='round'?524:504,height:524,objectFit:'cover',borderRadius:theme.artwork==='round'?'50%':theme.artwork==='paper'?2:theme.artwork==='glass'?32:18,border:`2px solid ${theme.foreground}44`,filter:theme.artwork==='mono'?'grayscale(1)':undefined,boxShadow:theme.artwork==='paper'?'14px 18px 0 #ab957833':'0 12px 35px #0004'}}/>
    <div style={{position:'absolute',left:136,top:622,width:550,height:100,fontSize:fit(title,54,550,72),lineHeight:1.1,fontWeight:600,overflowWrap:'anywhere'}}>{title}</div>
    <svg style={{position:'absolute',left:705,top:657}} width="44" height="44" viewBox="0 0 40 40"><path d="M20 34 6 20 C-5 7 12 0 20 11 C28 0 45 7 34 20Z" fill="none" stroke={`${theme.foreground}b0`} strokeWidth="3"/></svg>
    <AudioVisualizer spectrum={spectrum} time={time} accent={theme.accent} foreground={theme.foreground}/>
    <div style={{position:'absolute',left:136,top:852,width:610,height:8,borderRadius:8,background:`${theme.foreground}44`}}><div style={{width:`${motion.progress*100}%`,height:8,borderRadius:8,background:theme.accent}}/><div style={{position:'absolute',left:`${motion.progress*100}%`,top:-6,width:20,height:20,borderRadius:'50%',background:theme.foreground,boxShadow:`0 0 16px ${theme.accent}88`}}/></div>
    <div style={{position:'absolute',left:136,top:876,width:610,display:'flex',justifyContent:'space-between',fontSize:23}}><span>{clock(time)}</span><span>{clock(duration)}</span></div>
    <div style={{position:'absolute',left:136,top:914,filter:invertControls?'invert(1)':undefined}}><Controls accent={invertControls?'#ffffff':theme.accent}/></div>
    <Lyrics cues={cues} time={time} theme={theme} lyricFont={lyricFont}/>
  </AbsoluteFill>;
}
