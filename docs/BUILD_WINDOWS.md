# 수정한 소스로 Windows 설치본 만들기

Windows x64에서 검증했습니다. 소스 개발에는 Node.js 22+, 설치본 패키징에는 Python 3.11+와 Windows의 .NET Framework C# 컴파일러가 필요합니다. 새 npm 패키지나 전역 빌드 도구는 사용하지 않습니다.

## 가장 간단한 방법: 기존 설치본의 런타임 재사용

1. 최신 리릭 뮤직 Windows 설치본을 설치합니다.
2. 이 저장소를 받고 `npm.cmd ci --ignore-scripts`를 실행합니다.
3. Python을 준비한 뒤 저장소 루트에서 실행합니다.

```powershell
$app = Join-Path $env:LOCALAPPDATA 'Programs\LyricMusic'
New-Item -ItemType Directory -Force .\work\installer-payload | Out-Null
Copy-Item -LiteralPath (Join-Path $app 'runtime') -Destination .\work\installer-payload\runtime -Recurse
.\windows\Build-Installer.ps1 `
  -StagingDirectory .\work\installer-payload `
  -RuntimeDownloads (Join-Path $app 'runtime') `
  -OutputFile .\release\Lyric-Music-Setup-x64.exe
```

기본 설치 위치를 바꿨다면 `$app`을 실제 경로로 바꾸세요. 대상 staging 폴더에는 검증한 런타임만 두세요. 원본 음원·가사·작업 사본은 패키징하지 않습니다.

`Build-Installer.ps1`은 실행기·제거 프로그램을 컴파일하고, 공개 소스·설치된 의존성·폰트·샘플·런타임만 묶은 뒤 SHA-256이 내장된 설치 파일을 만듭니다. 실행 중인 앱이나 설치 프로그램을 대상으로 파일을 덮어쓰지 마세요.

## v1.2.2에서 검증한 런타임

- Node.js 24.22.1 x64
- Chrome for Testing 156.0.8078.47: 일반 Chrome/Edge가 없을 때 화면용 대체 브라우저
- Chrome Headless Shell 157.0.8080.0: 영상 렌더링
- BtbN FFmpeg n9.0.2-36 LGPL shared 및 Remotion 4.0.538 네이티브 구성 요소

구체적인 출처·라이선스와 해시는 `THIRD-PARTY-NOTICES.md`, 설치본의 `RUNTIME-NOTICES.txt`, `SHA256.json`을 확인하세요. 런타임을 업데이트하면 빌드 스크립트의 Node 해시·폴더 이름과 출처 고지도 함께 갱신하고 재검증하세요.
