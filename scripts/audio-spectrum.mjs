import {execFileSync} from 'node:child_process';
import {mediaTool} from './runtime-tools.mjs';
export const SAMPLE_RATE=32000;
export const FFT_SIZE=4096;
export const BAR_COUNT=60;
export const ANALYSIS_FPS=30;
// Precomputed Hann window, bit-reversal, twiddle factors, and reusable FFT buffers.
const HANN = new Float64Array(FFT_SIZE);
let HANN_SUM = 0;
for (let i = 0; i < FFT_SIZE; i++) {
  const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (FFT_SIZE - 1));
  HANN[i] = w;
  HANN_SUM += w;
}
const POWER_SCALE = (2 / HANN_SUM) ** 2;
const BIT_REV = new Uint16Array(FFT_SIZE);
for (let i = 0; i < FFT_SIZE; i++) {
  let x = i, r = 0;
  for (let b = 1; b < FFT_SIZE; b <<= 1) { r = (r << 1) | (x & 1); x >>= 1; }
  BIT_REV[i] = r;
}
const TWIDDLE_COS = new Float64Array(FFT_SIZE / 2);
const TWIDDLE_SIN = new Float64Array(FFT_SIZE / 2);
for (let i = 0; i < FFT_SIZE / 2; i++) {
  const angle = (-2 * Math.PI * i) / FFT_SIZE;
  TWIDDLE_COS[i] = Math.cos(angle);
  TWIDDLE_SIN[i] = Math.sin(angle);
}
const WORK_RE = new Float64Array(FFT_SIZE);
const WORK_IM = new Float64Array(FFT_SIZE);

// Hann-windowed radix-2 FFT. Power is averaged across channels, avoiding
// cancellation when a stereo recording has opposite-phase left/right samples.
function powerSpectrum(samples, center, channel, channels, out) {
  const n = FFT_SIZE, half = n >> 1, offset = center - half;
  for (let i = 0; i < n; i++) {
    const rev = BIT_REV[i];
    const index = offset + i;
    const sampleIndex = index * channels + channel;
    WORK_RE[rev] = index >= 0 && sampleIndex < samples.length ? samples[sampleIndex] * HANN[i] : 0;
    WORK_IM[rev] = 0;
  }
  for (let size = 2; size <= n; size <<= 1) {
    const halfSize = size >> 1;
    const step = n / size;
    for (let start = 0; start < n; start += size) {
      for (let j = 0, tw = 0; j < halfSize; j++, tw += step) {
        const a = start + j, b = a + halfSize;
        const wr = TWIDDLE_COS[tw], wi = TWIDDLE_SIN[tw];
        const rb = WORK_RE[b], ib = WORK_IM[b];
        const tr = wr * rb - wi * ib, ti = wr * ib + wi * rb;
        WORK_RE[b] = WORK_RE[a] - tr;
        WORK_IM[b] = WORK_IM[a] - ti;
        WORK_RE[a] += tr;
        WORK_IM[a] += ti;
      }
    }
  }
  for (let i = 0; i <= half; i++) {
    out[i] = (WORK_RE[i] * WORK_RE[i] + WORK_IM[i] * WORK_IM[i]) * POWER_SCALE;
  }
  return out;
}
export const frequencies=Array.from({length:BAR_COUNT},(_,i)=>45*(14000/45)**(i/(BAR_COUNT-1)));
const ratio=frequencies[1]/frequencies[0];
const filters=frequencies.map(f=>{
  const lo=f/ratio,hi=f*ratio,weights=[];
  for(let k=Math.floor(lo*FFT_SIZE/SAMPLE_RATE);k<=Math.ceil(hi*FFT_SIZE/SAMPLE_RATE);k++) {
    const hz=k*SAMPLE_RATE/FFT_SIZE;
    const weight=Math.max(0,hz<f?(hz-lo)/(f-lo):(hi-hz)/(hi-f));
    if(weight>0)weights.push([k,weight]);
  }
  // Very low narrow bands can fall between FFT bins; interpolate those bins.
  if(!weights.length){const bin=f*FFT_SIZE/SAMPLE_RATE,k=Math.floor(bin);return [[k,1-(bin-k)],[k+1,bin-k]];}
  return weights;
});
export function analyzePcm(samples,{channels=2,duration=samples.length/channels/SAMPLE_RATE}={}) {
  if(!Number.isFinite(duration)||duration<=0||!Number.isInteger(channels)||channels<1)throw new Error('오디오 분석 입력을 확인해주세요.');
  const previous=new Float64Array(BAR_COUNT),frames=[];
  const powers=Array.from({length:channels},()=>new Float64Array(FFT_SIZE/2+1));
  const totalFrames=Math.ceil(duration*ANALYSIS_FPS);
  for(let frame=0;frame<totalFrames;frame++) {
    const center=Math.round(frame*SAMPLE_RATE/ANALYSIS_FPS);
    for(let c=0;c<channels;c++)powerSpectrum(samples,center,c,channels,powers[c]);
    const row=new Array(BAR_COUNT);
    for(let index=0;index<BAR_COUNT;index++) {
      const filter=filters[index];
      let power=0,total=0;
      for(let f=0;f<filter.length;f++){const bin=filter[f][0],weight=filter[f][1];for(let c=0;c<channels;c++)power+=powers[c][bin]*weight/channels;total+=weight;}
      const db=10*Math.log10(Math.max(1e-14,power/total));
      // Fixed dB scale: quiet passages stay quiet (no per-frame normalization).
      const target=Math.min(1,Math.max(0,(db+66)/54))**1.6;
      const tau = target > previous[index] ? 0.08 : 0.22;
      const alpha=1-Math.exp(-1/(ANALYSIS_FPS*tau));
      previous[index]+=alpha*(target-previous[index]);
      row[index]=Math.round(previous[index]*10000)/10000;
    }
    frames.push(row);
  }
  return {version:1,fps:ANALYSIS_FPS,barCount:BAR_COUNT,duration,frequencies,frames};
}
export function analyzeAudio(file,duration) {
  const buffer=execFileSync(mediaTool('ffmpeg'),['-v','error','-threads','0','-protocol_whitelist','file,pipe','-i',file,'-map','0:a:0','-vn','-ac','2','-ar',String(SAMPLE_RATE),'-f','f32le','pipe:1'],{maxBuffer:512*1024*1024,windowsHide:true});
  const count=Math.floor(buffer.byteLength/4);
  const aligned=buffer.byteOffset%4===0?new Float32Array(buffer.buffer,buffer.byteOffset,count):new Float32Array(Uint8Array.from(buffer).buffer,0,count);
  return analyzePcm(aligned,{channels:2,duration});
}
