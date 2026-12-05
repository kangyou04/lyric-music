import React, {useEffect, useState} from 'react';
import {cancelRender, continueRender, delayRender, staticFile} from 'remotion';
type Spectrum={version:number;fps:number;barCount:number;duration:number;frames:number[][]};
export function AudioVisualizer({spectrum,time,accent='#ff99d0',foreground='#ffffff',portrait=false}:{spectrum:string;time:number;accent?:string;foreground?:string;portrait?:boolean}) {
  const [handle]=useState(()=>delayRender('음원 주파수 데이터 로딩'));
  const [data,setData]=useState<Spectrum|null>(null);
  useEffect(()=>{
    let cancelled=false;
    fetch(staticFile(spectrum)).then(response=>{if(!response.ok)throw new Error('음원 분석 파일을 찾을 수 없습니다. 먼저 렌더 준비를 실행해주세요.');return response.json();}).then((value:Spectrum)=>{
      if(value.version!==1||value.barCount!==60||value.fps!==30||!Array.isArray(value.frames)||!value.frames.length||value.frames.some(row=>row.length!==60||row.some(v=>!Number.isFinite(v)||v<0||v>1)))throw new Error('음원 분석 데이터가 올바르지 않습니다.');
      if(!cancelled){setData(value);continueRender(handle);}
    }).catch(error=>{if(!cancelled)cancelRender(error);});
    return ()=>{cancelled=true;};
  },[spectrum,handle]);
  if(!data)return null;
  const position=Math.min(data.frames.length-1,Math.max(0,time*data.fps));
  const lower=Math.floor(position),upper=Math.min(data.frames.length-1,lower+1),fraction=position-lower;
  const barWidth=portrait?7:5;
  const boxStyle=portrait
    ? {position:'absolute' as const,left:140,top:1470,width:800,height:74,display:'flex',alignItems:'end',justifyContent:'center',gap:6}
    : {position:'absolute' as const,left:136,top:750,width:610,height:70,display:'flex',alignItems:'end',gap:5};
  return <div style={boxStyle}>{Array.from({length:60},(_,i)=>{
    const energy=data.frames[lower][i]*(1-fraction)+data.frames[upper][i]*fraction;
    return <div key={i} style={{width:barWidth,height:7+63*energy,borderRadius:999,background:i<14?accent:`${foreground}cc`,boxShadow:i<14?`0 0 12px ${accent}66`:undefined}}/>;
  })}</div>;
}
