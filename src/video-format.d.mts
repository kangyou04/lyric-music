export type VideoAspect = 'landscape' | 'portrait';
export type VideoFormat = {
  id: VideoAspect;
  name: string;
  width: number;
  height: number;
  label: string;
};
export const VIDEO_FORMATS: VideoFormat[];
export function getVideoFormat(id?: string): VideoFormat;
