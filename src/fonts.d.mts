export type FontChoice={id:string;name:string;family:string;activeWeight:number;faces:{asset:string;weight:string}[]};
export const FONTS:FontChoice[];
export function getFont(id?:string):FontChoice;
