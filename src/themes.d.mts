export type Theme={id:string;name:string;description:string;background:string;gradient:string;foreground:string;muted:string;accent:string;accentSoft:string;artwork:string};
export const THEMES:Theme[];
export function getTheme(id?:string):Theme;
