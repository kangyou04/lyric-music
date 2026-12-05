export const THEMES=[
  {id:'midnight',name:'미드나이트 LP',description:'딥 인디고와 로즈 골드, 클래식 바이닐',background:'#0e0b16',gradient:'radial-gradient(ellipse at 22% 18%,#3a2648 0%,transparent 58%),radial-gradient(ellipse at 82% 88%,#1f2347 0%,transparent 60%),linear-gradient(155deg,#120e1c,#090710)',foreground:'#fbf9ff',muted:'#b7adc6',accent:'#f5b5d8',accentSoft:'#c98cb8',artwork:'vinyl'},
  {id:'cream',name:'크림 페이퍼',description:'따뜻한 아트북 여백과 에디토리얼 타이포',background:'#f4efe4',gradient:'radial-gradient(ellipse at 18% 12%,#fcf9f2 0%,transparent 62%),linear-gradient(140deg,#f5efe2,#e6dcc9)',foreground:'#1e1b16',muted:'#766d60',accent:'#b85735',accentSoft:'#d08f6c',artwork:'paper'},
  {id:'aurora',name:'오로라 글라스',description:'딥 사파이어와 프로스티드 글라스 레이어',background:'#06131f',gradient:'radial-gradient(ellipse at 14% 84%,#0f5c6e 0%,transparent 55%),radial-gradient(ellipse at 86% 16%,#33246b 0%,transparent 56%),linear-gradient(160deg,#081928,#040c14)',foreground:'#f3fdff',muted:'#9cbcc8',accent:'#7ef2e8',accentSoft:'#7cb3f0',artwork:'glass'},
  {id:'forest',name:'포레스트 룸',description:'깊은 보태니컬 그린과 웜 세이지 글로우',background:'#0c1e18',gradient:'radial-gradient(ellipse at 24% 22%,#2b4d3c 0%,transparent 58%),radial-gradient(ellipse at 80% 85%,#1b3328 0%,transparent 55%),linear-gradient(150deg,#0e221b,#081410)',foreground:'#f4f3e6',muted:'#a5b5a1',accent:'#cfe3a1',accentSoft:'#8ead7a',artwork:'round'},
  {id:'mono',name:'모노 스튜디오',description:'하이엔드 블랙 앤 화이트, 아키텍처 그리드',background:'#0b0c0e',gradient:'radial-gradient(ellipse at 25% 20%,#262930 0%,transparent 58%),linear-gradient(145deg,#14161a,#090a0c)',foreground:'#fafafa',muted:'#9ca1aa',accent:'#ffffff',accentSoft:'#9da3ad',artwork:'mono'}
];
export function getTheme(id='midnight'){
  const result=THEMES.find(theme=>theme.id===id);
  if(!result)throw new Error('지원하지 않는 디자인입니다.');
  return result;
}
