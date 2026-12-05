import type {VideoAspect} from './video-format.mjs';
export type Cue = {start:number; end:number; text:string};
export type VideoProps = {spectrum:string; title:string; audio:string; cover:string; duration:number; cues:Cue[];theme?:string;font?:string;background?:string;aspect?:VideoAspect};
