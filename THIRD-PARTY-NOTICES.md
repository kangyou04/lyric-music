# 제3자 구성 요소와 출처

이 배포본의 프로젝트명은 **리릭 뮤직(Lyric Music)**이며 유지관리자는 **kangyou04**입니다. 초기 개발에서 참고한 MusicStep 자료의 명칭이 일부 내부 ID에 남아 있습니다. 원본 배포 ZIP 자체는 공개 저장소·Release에 포함하지 않습니다.

MIT 허가는 유지관리자가 권리를 가진 프로젝트 코드와 수정 부분에 적용합니다. 원본 자료나 제3자 코드·음원·이미지·폰트의 권리를 새로 부여하거나, 외부 구성 요소의 라이선스를 대체하는 것은 아닙니다. 기존 고지는 유지해야 합니다.

## 앱 의존성

- Remotion/bundler/renderer 4.0.538: `licenses/REMOTION-LICENSE.md`. 개인·조직에 따라 이용 조건이 다릅니다. https://www.remotion.dev/license
- React/React DOM 19.2.0: MIT. https://github.com/facebook/react
- TypeScript와 React 타입은 개발 검증용입니다. 하위 의존성의 버전은 package-lock.json, 라이선스는 각 npm 패키지에 있습니다.
- Pretendard 1.3.9: SIL OFL 1.1. `licenses/PRETENDARD-OFL.txt`.
- 고운바탕·고운돋움·나눔명조: SIL OFL 1.1. 각 OFL 파일과 `licenses/FONTS-SOURCES.md`의 고정 출처·해시 참조. 폰트 파일은 수정하지 않았습니다.

## Windows 설치본의 런타임

소스 Git에는 런타임·node_modules를 올리지 않지만 Windows 설치본에는 다음 구성 요소를 포함합니다.

- Node.js 24.22.1: https://nodejs.org/dist/v24.22.1/ — NODE-LICENSE.txt 포함.
- Google Chrome for Testing 156.0.8078.47: https://googlechromelabs.github.io/chrome-for-testing/ — ABOUT 및 chrome://credits.
- Chrome Headless Shell 157.0.8080.0: https://storage.googleapis.com/chrome-for-testing-public/157.0.8080.0/win64/chrome-headless-shell-win64.zip — LICENSE.headless_shell 포함.
- BtbN FFmpeg n9.0.2-36-g6882969ce9, LGPL shared: https://github.com/BtbN/FFmpeg-Builds — LICENSE.txt와 문서 포함. FFmpeg 소스: https://github.com/FFmpeg/FFmpeg/tree/6882969ce9
- Remotion compositor의 별도 FFmpeg 7.1 구성 요소는 GPLv2+입니다. 출처·빌드 코드: https://github.com/remotion-dev/rust-ffmpeg-splitter 와 https://github.com/remotion-dev/remotion/tree/v4.0.538 . 상세: https://www.remotion.dev/docs/acknowledgements

설치 폴더의 RUNTIME-NOTICES.txt, SHA256.json 및 포함된 원문 라이선스도 확인하세요. 런타임은 자동 업데이트되지 않습니다. 제3자 구성 요소를 수정·재배포하면 해당 조건도 따라야 합니다.
