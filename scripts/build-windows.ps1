param(
    [switch]$IncludeNvidia
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$venvPython = Join-Path $repoRoot '.venv\Scripts\python.exe'
$builder = Join-Path $repoRoot 'node_modules\.bin\electron-builder.cmd'
$buildRoot = Join-Path $repoRoot '.build'
$workerBundle = Join-Path $buildRoot 'py\scriba-worker\scriba-worker.exe'

if (-not (Test-Path -LiteralPath $venvPython -PathType Leaf)) { throw 'Execute .\scripts\setup-local.ps1 antes de gerar o instalador.' }
if (-not (Test-Path -LiteralPath $builder -PathType Leaf)) { throw 'Execute npm ci antes de gerar o instalador.' }

& $venvPython -m pip install --disable-pip-version-check -r (Join-Path $repoRoot 'requirements-build.txt')
if ($LASTEXITCODE -ne 0) { throw 'Não foi possível preparar o empacotador Python.' }

$pyArgs = @(
    '-m', 'PyInstaller', '--noconfirm', '--clean', '--onedir', '--console',
    '--name', 'scriba-worker', '--paths', $repoRoot,
    '--distpath', (Join-Path $buildRoot 'py'),
    '--workpath', (Join-Path $buildRoot 'py-work'),
    '--specpath', (Join-Path $buildRoot 'py-spec'),
    '--collect-all', 'faster_whisper',
    '--collect-binaries', 'ctranslate2',
    '--collect-binaries', 'av',
    '--collect-data', 'huggingface_hub',
    '--collect-all', 'rapidocr',
    '--collect-binaries', 'onnxruntime'
)

if ($IncludeNvidia) {
    $sitePackages = (& $venvPython -c 'import site; print(site.getsitepackages()[0])').Trim()
    if ($LASTEXITCODE -ne 0) { throw 'Não foi possível localizar os pacotes NVIDIA.' }
    foreach ($component in @('cublas', 'cudnn', 'cuda_runtime')) {
        $source = Join-Path $sitePackages "nvidia\$component\bin"
        if (-not (Test-Path -LiteralPath $source -PathType Container)) {
            throw "Bibliotecas NVIDIA ausentes: $component. Execute .\scripts\setup-local.ps1 -EnableNvidia."
        }
        $pyArgs += @('--add-binary', "$source;nvidia/$component/bin")
    }
}

$pyArgs += (Join-Path $repoRoot 'worker\launcher.py')
& $venvPython @pyArgs
if ($LASTEXITCODE -ne 0) { throw 'Falha ao empacotar os workers Python.' }
if (-not (Test-Path -LiteralPath $workerBundle -PathType Leaf)) { throw 'O worker empacotado não foi encontrado.' }

$speechProbe = & $workerBundle speech --check --download-root (Join-Path $buildRoot 'model-probe') | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or -not $speechProbe.transcriptionReady) { throw 'O worker empacotado não passou na verificação de transcrição.' }
$reportProbe = & $workerBundle report --probe | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or -not $reportProbe.ready) { throw 'O worker empacotado não passou na verificação de capturas e Word.' }

Push-Location $repoRoot
try {
    & $builder --win nsis --x64 --publish never
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao gerar o instalador NSIS.' }
} finally {
    Pop-Location
}

Write-Output 'Instalador criado em dist/. O instalador oferece atalho na área de trabalho.'
