param(
  [Parameter(Mandatory=$true)][string]$StagingDirectory,
  [Parameter(Mandatory=$true)][string]$RuntimeDownloads,
  [Parameter(Mandatory=$true)][string]$OutputFile,
  [string]$PythonExecutable='python'
)
$ErrorActionPreference='Stop'
$stage=(Resolve-Path -LiteralPath $StagingDirectory).Path
$downloads=(Resolve-Path -LiteralPath $RuntimeDownloads).Path
$compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if(-not(Test-Path -LiteralPath $compiler)){throw '.NET Framework C# compiler is required.'}
if((Get-FileHash -LiteralPath (Join-Path $downloads 'node.exe')).Hash -ne 'D702DAA815EABBFF763C7D3808E235CF031CF2CA70211B56847BC72F51E240E5'){throw 'Node runtime checksum mismatch.'}
foreach($folder in @('runtime\browser\chrome-win64','runtime\media\ffmpeg-n9.0-latest-win64-lgpl-shared-9.0','runtime\headless\chrome-headless-shell-win64')){
  if(-not(Test-Path -LiteralPath (Join-Path $stage $folder))){throw "Extract the reviewed runtime into $folder first."}
}
$icon=Join-Path $PSScriptRoot LyricMusic.ico
& $compiler /nologo /target:winexe /platform:x64 "/win32icon:$icon" "/out:$stage\LyricMusic.exe" /reference:System.Windows.Forms.dll /reference:System.Drawing.dll "$PSScriptRoot\Launcher.cs"
if($LASTEXITCODE -ne 0){throw 'Launcher compilation failed.'}
& $compiler /nologo /target:winexe /platform:x64 /define:UNINSTALLER "/win32icon:$icon" "/out:$stage\Uninstall.exe" /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.IO.Compression.dll "$PSScriptRoot\Setup.cs"
if($LASTEXITCODE -ne 0){throw 'Uninstaller compilation failed.'}
$archive=Join-Path (Split-Path $stage -Parent) 'lyric-music-payload.zip'
& $PythonExecutable "$PSScriptRoot\stage-installer.py" $stage $downloads $archive
if($LASTEXITCODE -ne 0){throw 'Payload generation failed.'}
$hash=(Get-FileHash -LiteralPath $archive).Hash
$hashSource=Join-Path $stage PayloadHash.cs
"partial class Setup { const string PayloadHash = `"$hash`"; }" | Set-Content -Encoding utf8 -LiteralPath $hashSource
$output=[IO.Path]::GetFullPath($OutputFile)
New-Item -ItemType Directory -Force -Path (Split-Path $output -Parent) | Out-Null
& $compiler /nologo /target:winexe /platform:x64 "/win32icon:$icon" "/out:$output" "/resource:$archive,payload.zip" /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.IO.Compression.dll "$PSScriptRoot\Setup.cs" $hashSource
if($LASTEXITCODE -ne 0){throw 'Installer compilation failed.'}
Get-FileHash -LiteralPath $output -Algorithm SHA256
