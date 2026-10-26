"""Build a private-file-free installer payload with Python's standard library."""
import hashlib
import json
from pathlib import Path
import shutil
import sys
import zipfile

project = Path(__file__).resolve().parent.parent
stage, downloads, archive = map(lambda x: Path(x).resolve(), sys.argv[1:4])
files = []

def copy(source, relative):
    if source.is_symlink():
        raise RuntimeError(f'Linked file rejected: {source}')
    target = stage / relative
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(source, target)
    files.append(relative.as_posix())

for folder in ['scripts', 'src', 'ui', 'licenses', 'windows', 'node_modules', 'public/fonts', 'samples']:
    for source in sorted((project / folder).rglob('*')):
        if source.is_file() and '.cache' not in source.parts and '.bin' not in source.parts:
            copy(source, Path('app') / source.relative_to(project))
for name in ['package.json', 'package-lock.json', '.npmrc', 'tsconfig.json', 'README.md', 'THIRD-PARTY-NOTICES.md']:
    copy(project / name, Path('app') / name)
copy(project / 'public/assets/PretendardVariable.woff2', Path('app/public/assets/PretendardVariable.woff2'))
for name in ['LyricMusic.exe', 'Uninstall.exe']:
    files.append(name)
copy(downloads / 'node.exe', Path('runtime/node.exe'))
copy(downloads / 'NODE-LICENSE.txt', Path('runtime/NODE-LICENSE.txt'))
for folder in ['runtime/browser', 'runtime/media', 'runtime/headless']:
    for source in sorted((stage / folder).rglob('*')):
        if source.is_file():
            if source.is_symlink():
                raise RuntimeError('Linked runtime rejected')
            files.append(source.relative_to(stage).as_posix())

notices = '''리릭 뮤직 Windows runtime notices
Node.js 24.22.1: https://nodejs.org/dist/v24.22.1/ (license included)
Chrome for Testing 156.0.8078.47: Google official distribution. ABOUT and chrome://credits are included.
https://googlechromelabs.github.io/chrome-for-testing/
Chrome Headless Shell 157.0.8080.0: dedicated rendering runtime, with LICENSE.headless_shell included.
https://storage.googleapis.com/chrome-for-testing-public/157.0.8080.0/win64/chrome-headless-shell-win64.zip
ZIP SHA256: AD0FE78FBE0783035FD71F81CD876A2E81962A40AC7DE6B4F7AFCBEB00901C11
FFmpeg n9.0.2-36-g6882969ce9-20261025: BtbN LGPL shared build. LICENSE.txt and documentation are included.
https://github.com/BtbN/FFmpeg-Builds (build scripts and releases)
https://github.com/FFmpeg/FFmpeg/tree/6882969ce9 (FFmpeg source)
Remotion 4.0.538 includes separate native components and a GPL FFmpeg 7.1 build.
https://www.remotion.dev/docs/acknowledgements
https://github.com/remotion-dev/rust-ffmpeg-splitter (source and build scripts)
https://github.com/remotion-dev/remotion/tree/v4.0.538
Remotion license is included in app/node_modules/remotion/LICENSE.md.
The bundled runtimes do not update automatically. Distribute an updated installer for runtime security updates.
'''
(stage / 'RUNTIME-NOTICES.txt').write_text(notices, encoding='utf-8')
files.append('RUNTIME-NOTICES.txt')
(stage / 'app-id.txt').write_text('LyricMusic.Desktop.2026', encoding='utf-8')
files.append('app-id.txt')
files = sorted(set(files))
manifest = {name: hashlib.file_digest((stage / name).open('rb'), 'sha256').hexdigest() for name in files}
(stage / 'SHA256.json').write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding='utf-8')
files.append('SHA256.json')
(stage / 'installed-files.txt').write_text('\n'.join(files) + '\n', encoding='utf-8')
files.append('installed-files.txt')
archive.parent.mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(archive, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=1) as output:
    for name in files:
        output.write(stage / name, name)
print(json.dumps({'files': len(files), 'zip_bytes': archive.stat().st_size,
                  'sha256': hashlib.file_digest(archive.open('rb'), 'sha256').hexdigest().upper()}))
