export const FONTS=[
  {id:'pretendard',name:'프리텐다드',family:'MusicStep',activeWeight:600,faces:[{asset:'assets/PretendardVariable.woff2',weight:'100 900'}]},
  {id:'gowun-batang',name:'고운바탕',family:'MusicStepGowunBatang',activeWeight:600,faces:[{asset:'fonts/GowunBatang-Regular.ttf',weight:'400'},{asset:'fonts/GowunBatang-Bold.ttf',weight:'700'}]},
  {id:'gowun-dodum',name:'고운돋움',family:'MusicStepGowunDodum',activeWeight:400,faces:[{asset:'fonts/GowunDodum-Regular.ttf',weight:'400'}]},
  {id:'nanum-myeongjo',name:'나눔명조',family:'MusicStepNanumMyeongjo',activeWeight:600,faces:[{asset:'fonts/NanumMyeongjo-Regular.ttf',weight:'400'},{asset:'fonts/NanumMyeongjo-Bold.ttf',weight:'700'}]}
];
export function getFont(id='pretendard'){
  const result=FONTS.find(font=>font.id===id);
  if(!result)throw new Error('지원하지 않는 자막 글꼴입니다.');
  return result;
}
