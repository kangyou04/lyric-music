export const VIDEO_FORMATS = [
  {id: 'landscape', name: '16:9 가로', width: 1920, height: 1080, label: 'Full HD · 1920 × 1080'},
  {id: 'portrait', name: '9:16 쇼츠', width: 1080, height: 1920, label: '쇼츠 세로 · 1080 × 1920'}
];

export function getVideoFormat(id = 'landscape') {
  const result = VIDEO_FORMATS.find(format => format.id === id);
  if (!result) throw new Error('지원하지 않는 화면 비율입니다.');
  return result;
}
