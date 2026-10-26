# 소스 수정과 기여

Fork → 브랜치 생성 → 수정 → 검증 → Pull Request 순서로 기여할 수 있습니다.

## 개발 환경

- Windows x64, Node.js 22 이상과 npm
- 소스 설치: `npm.cmd ci --ignore-scripts`
- `npm.cmd start` 후 http://127.0.0.1:18650

이미 Windows 설치본을 설치했다면 다음과 같이 내장 런타임을 사용할 수 있습니다.

```powershell
$app = Join-Path $env:LOCALAPPDATA 'Programs\LyricMusic'
$media = Join-Path $app 'runtime\media\ffmpeg-n9.0-latest-win64-lgpl-shared-9.0\bin'
$env:MUSICSTEP_FFMPEG = Join-Path $media 'ffmpeg.exe'
$env:MUSICSTEP_FFPROBE = Join-Path $media 'ffprobe.exe'
$env:MUSICSTEP_BROWSER = Join-Path $app 'runtime\headless\chrome-headless-shell-win64\chrome-headless-shell.exe'
npm.cmd start
```

별도 설치 도구를 쓰는 경우에도 환경 변수에는 실행 파일의 **절대 경로**를 지정합니다. 프로젝트 폴더 안에 복사한 FFmpeg 실행 파일은 허용하지 않습니다. 자동 npm 설치·브라우저 다운로드는 하지 않습니다.

## 검증

```powershell
npm.cmd run test
npm.cmd run typecheck
npm.cmd run build
npm.cmd audit --omit=dev
```

영상 동작을 수정했다면 직접 짧은 음원·SRT로 렌더링해 해상도·재생 시간·자막·음성과 취소 동작도 확인하세요.

## 개인 파일 보호

`input/`, `output/`, `.musicstep/`, 음원·가사·영상·설치 바이너리는 Git에 올리지 않습니다. 샘플 폴더에는 개인 자료를 넣지 마세요. 비밀 키나 인증 정보가 필요한 앱이 아닙니다.

## 호환성

사용자 입력과 이전 완성 영상을 임의로 삭제하지 않습니다. 내부 `MUSICSTEP_*` 환경 변수와 작업 디렉터리 이름을 바꾸면 Windows 실행기·서버·CLI를 함께 검증해야 합니다.
