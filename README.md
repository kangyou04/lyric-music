# 리릭 뮤직 · Lyric Music

**내 음악과 가사를 한 편의 리릭비디오로 만드는 로컬 Windows 앱.**

[Windows 설치본 다운로드](https://github.com/kangyou04/lyric-music/releases/latest) · [사용법](docs/USAGE.md) · [수정·개발](CONTRIBUTING.md) · [Windows 빌드](docs/BUILD_WINDOWS.md)

## 그대로 사용하기

1. [최신 릴리스](https://github.com/kangyou04/lyric-music/releases/latest)에서 Windows ZIP을 받습니다.
2. 압축을 풀고 `Lyric-Music-Setup-x64.exe`를 실행합니다.
3. 설치 후 바탕화면의 **리릭 뮤직** 아이콘을 누릅니다.
4. MP3/WAV와 SRT 가사를 선택하고 **영상 만들기**를 누릅니다.

Windows 10/11 x64용입니다. 설치본에는 Node.js·FFmpeg·렌더 브라우저·폰트가 포함됩니다. 일반 사용자는 개발 도구를 별도로 설치할 필요가 없습니다. 코드 서명이 없는 설치본이므로 Windows 확인 경고가 나올 수 있습니다.

## 기능

- MP3/WAV 재생과 가사 미리보기, 클릭·드래그 가능한 플레이바와 5초 이동
- 디자인 5종과 **내 배경** 이미지 선택
- 프리텐다드·고운바탕·고운돋움·나눔명조 자막 글꼴
- 커버 이미지 선택 사항, 전체 배경 이미지 선택 사항
- 제작 중 취소, 기존 완성 영상 보존
- **1920×1080 · 30fps · H.264/AAC MP4** 내보내기
- 음원·가사·이미지는 외부 서비스로 전송하지 않고 PC 안에서 처리

SRT 자동 받아쓰기는 포함하지 않습니다. 가사 시간은 사용자가 준비한 SRT를 따릅니다.

## 화면 미리보기

![리릭 뮤직 샘플 화면](docs/demo.jpg)

## 속도 개선

v1.2.2는 전용 Chrome Headless Shell, 브라우저 재사용, 메모리에 맞춘 최대 4개 병렬 처리와 x264 veryfast를 사용합니다. 해상도·프레임률·CRF 18은 유지합니다.

개발 PC의 동일한 30초 영상에서 렌더·검증 구간이 **73.4초 → 30.0초**였습니다. 입력·환경 검사 등 초기 준비 시간은 별도이며, 컴퓨터·디자인·동시 실행 프로그램에 따라 달라집니다. [측정 조건](docs/PERFORMANCE.md)

## 소스를 수정해서 사용하기

이 저장소를 Fork하거나 Code → Download ZIP으로 받은 다음, Node.js 22 이상을 준비합니다.

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run test
npm.cmd run typecheck
npm.cmd run build
npm.cmd start
```

개발 화면: http://127.0.0.1:18650

음원 미리보기는 브라우저에서 가능하지만 MP4 제작에는 FFmpeg·ffprobe·Chromium 계열 렌더 브라우저가 필요합니다. 이미 설치한 리릭 뮤직의 런타임을 사용하는 방법은 [개발 안내](CONTRIBUTING.md)에 있습니다.

수정할 곳:

| 영역 | 파일 |
|---|---|
| 화면·업로드·재생·디자인 선택 | `ui/` |
| 최종 영상 레이아웃 | `src/LyricVideo.tsx` |
| 디자인·글꼴 목록 | `src/themes.mjs`, `src/fonts.mjs` |
| 렌더·속도 설정 | `scripts/render-engine.mjs`, `scripts/render-settings.mjs` |
| 로컬 서버·파일 검증·취소 | `scripts/` |
| Windows 실행기·설치기 | `windows/` |

일부 `MusicStep` 내부 ID·`MUSICSTEP_*` 환경 변수는 기존 작업과의 호환성을 위해 유지합니다. 사용자에게 표시되는 앱 이름은 **리릭 뮤직**입니다.

## 공개 범위와 라이선스

프로젝트는 **kangyou04**가 유지 관리합니다. 원본 배포 ZIP, 개인 음원·가사·이미지, 작업 기록, 모델 파일, 로그인 정보는 저장소에 포함하지 않습니다.

유지관리자가 권리를 가진 프로젝트 코드와 수정 부분에는 [MIT License](LICENSE)를 적용합니다. 외부 구성 요소의 권리까지 새로 부여하는 것은 아닙니다. **Remotion은 이용 주체에 따른 별도 조건**, 폰트는 SIL OFL, 포함 런타임은 각 라이선스를 따릅니다. [제3자 고지](THIRD-PARTY-NOTICES.md)와 `licenses/`를 확인하세요.

완성 영상에 사용하는 음악·이미지·가사의 권리는 사용자가 확보해야 합니다.
