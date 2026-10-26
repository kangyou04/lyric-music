export const THEMES=[
  {id:'midnight',name:'미드나이트 LP',description:'퍼플과 로즈, 클래식 레코드',background:'#160f1b',gradient:'radial-gradient(ellipse at 25% 20%,#51394e,#160f1b 75%)',foreground:'#ffffff',muted:'#c4b8cc',accent:'#f3a6d2',accentSoft:'#d38bb7',artwork:'vinyl'},
  {id:'cream',name:'크림 페이퍼',description:'따뜻한 여백과 에디토리얼 타이포',background:'#eee9dc',gradient:'linear-gradient(130deg,#f7f3e8,#e7dfce)',foreground:'#28251f',muted:'#756e62',accent:'#a66140',accentSoft:'#c39272',artwork:'paper'},
  {id:'aurora',name:'오로라 글라스',description:'청록빛 오로라와 반투명 레이어',background:'#071a29',gradient:'radial-gradient(ellipse at 15% 85%,#184e62,transparent 60%),radial-gradient(ellipse at 90% 10%,#382561,#071a29 70%)',foreground:'#f0fcff',muted:'#a3c2cc',accent:'#7ee7e4',accentSoft:'#8bb7ed',artwork:'glass'},
  {id:'forest',name:'포레스트 룸',description:'깊은 그린과 부드러운 원형 앨범',background:'#122a23',gradient:'radial-gradient(ellipse at 20% 20%,#3f5e43,#10241e 80%)',foreground:'#f1f0df',muted:'#b0bba4',accent:'#c4d99c',accentSoft:'#91ac78',artwork:'round'},
  {id:'mono',name:'모노 스튜디오',description:'블랙 앤 화이트, 간결한 스튜디오',background:'#101113',gradient:'linear-gradient(135deg,#24262a,#0e0f11)',foreground:'#f6f6f2',muted:'#a7a9a9',accent:'#f2f2e9',accentSoft:'#b0b5b7',artwork:'mono'}
];
export function getTheme(id='midnight'){
  const result=THEMES.find(theme=>theme.id===id);
  if(!result)throw new Error('지원하지 않는 디자인입니다.');
  return result;
}
