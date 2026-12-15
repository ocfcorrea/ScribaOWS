param(
    [switch]$IncludeNvidia,
    [switch]$Store,
    [string]$StoreIdentityName,
    [string]$StorePublisher
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$venvPython = Join-Path $repoRoot '.venv\Scripts\python.exe'
$builder = Join-Path $repoRoot 'node_modules\.bin\electron-builder.cmd'
$buildRoot = Join-Path $repoRoot '.build'
$workerDist = if ($Store) { Join-Path $buildRoot 'py-store\worker' } else { Join-Path $buildRoot 'py' }
$workerBundle = if ($Store) { Join-Path $workerDist 'scriba-worker.exe' } else { Join-Path $workerDist 'scriba-worker\scriba-worker.exe' }

if (($StoreIdentityName -or $StorePublisher) -and (-not $Store -or -not $StoreIdentityName -or -not $StorePublisher)) {
    throw 'Informe -Store, -StoreIdentityName e -StorePublisher juntos.'
}

if (-not (Test-Path -LiteralPath $venvPython -PathType Leaf)) { throw 'Execute .\scripts\setup-local.ps1 antes de gerar o instalador.' }
if (-not (Test-Path -LiteralPath $builder -PathType Leaf)) { throw 'Execute npm ci antes de gerar o instalador.' }

& (Join-Path $PSScriptRoot 'build-whisper-vulkan.ps1')
if ($LASTEXITCODE -ne 0) { throw 'Não foi possível preparar o mecanismo Vulkan do Whisper.' }

$ErrorActionPreference = 'Continue'
& $venvPython -m pip install --disable-pip-version-check -r (Join-Path $repoRoot 'requirements-build.txt')
$pipExit = $LASTEXITCODE
$ErrorActionPreference = 'Stop'
if ($pipExit -ne 0) { throw 'Não foi possível preparar o empacotador Python.' }

$pyMode = if ($Store) { '--onefile' } else { '--onedir' }
$pyArgs = @(
    '-m', 'PyInstaller', '--noconfirm', '--clean', $pyMode, '--console',
    '--name', 'scriba-worker', '--paths', $repoRoot,
    '--distpath', $workerDist,
    '--workpath', (Join-Path $buildRoot $(if ($Store) { 'py-store\work' } else { 'py-work' })),
    '--specpath', (Join-Path $buildRoot $(if ($Store) { 'py-store\spec' } else { 'py-spec' })),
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

$pyArgs += @('--hidden-import', 'worker.whisper_cpp')
$pyArgs += (Join-Path $repoRoot 'worker\launcher.py')
$ErrorActionPreference = 'Continue'
& $venvPython @pyArgs
$pyExit = $LASTEXITCODE
$ErrorActionPreference = 'Stop'
if ($pyExit -ne 0) { throw 'Falha ao empacotar os workers Python.' }
if (-not (Test-Path -LiteralPath $workerBundle -PathType Leaf)) { throw 'O worker empacotado não foi encontrado.' }

$speechProbe = & $workerBundle speech --check --device cpu --download-root (Join-Path $buildRoot 'model-probe') | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or -not $speechProbe.transcriptionReady) { throw 'O worker empacotado não passou na verificação de transcrição pela CPU.' }
$reportProbe = & $workerBundle report --probe | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or -not $reportProbe.ready) { throw 'O worker empacotado não passou na verificação de capturas e Word.' }

Push-Location $repoRoot
try {
    if ($Store) {
        # AppX reserves OPC paths such as _rels. A single-file worker keeps
        # python-docx templates inside the PyInstaller archive.
        $config = Get-Content -LiteralPath (Join-Path $repoRoot 'package.json') -Raw | ConvertFrom-Json
        $config.build.extraResources[0].from = '.build/py-store/worker'
        # O AppX da Microsoft Store não recebe QR, convite ou imagem de doação.
        $config.build.files = @($config.build.files | Where-Object { $_ -ne 'assets/donate-pix.jpg' })
        if ($StoreIdentityName) {
            $config.build.appx | Add-Member -NotePropertyName identityName -NotePropertyValue $StoreIdentityName -Force
            $config.build.appx | Add-Member -NotePropertyName publisher -NotePropertyValue $StorePublisher -Force
        }
        $storeConfig = Join-Path $buildRoot 'store-config.json'
        $config.build | ConvertTo-Json -Depth 30 | Set-Content -LiteralPath $storeConfig -Encoding UTF8
        $ErrorActionPreference = 'Continue'
        & $builder --config $storeConfig --win appx --x64 --publish never
        $buildExit = $LASTEXITCODE
        $ErrorActionPreference = 'Stop'
        if ($buildExit -ne 0) { throw 'Falha ao gerar o pacote da Microsoft Store.' }
    } else {
        $config = Get-Content -LiteralPath (Join-Path $repoRoot 'package.json') -Raw | ConvertFrom-Json
        $donationJpeg = Join-Path $repoRoot 'assets\donate-pix.jpg'
        if (Test-Path -LiteralPath $donationJpeg -PathType Leaf) {
            $qrBytes = [System.IO.File]::ReadAllBytes($donationJpeg)
            if ($qrBytes.Length -lt 100 -or $qrBytes.Length -gt 2000000 -or $qrBytes[0] -ne 255 -or $qrBytes[1] -ne 216 -or $qrBytes[$qrBytes.Length - 2] -ne 255 -or $qrBytes[$qrBytes.Length - 1] -ne 217) {
                throw 'A imagem do QR Pix precisa ser um JPG válido de até 2 MB.'
            }
            $config.build.files += 'assets/donate-pix.jpg'
        }
        $installerConfig = Join-Path $buildRoot 'installer-config.json'
        $config.build | ConvertTo-Json -Depth 30 | Set-Content -LiteralPath $installerConfig -Encoding UTF8
        $ErrorActionPreference = 'Continue'
        & $builder --config $installerConfig --win nsis --x64 --publish never
        $buildExit = $LASTEXITCODE
        $ErrorActionPreference = 'Stop'
        if ($buildExit -ne 0) { throw 'Falha ao gerar o instalador NSIS.' }
    }
} finally {
    Pop-Location
}

if ($Store) {
    Write-Output 'Pacote AppX/MSIX de teste criado em dist/. O envio à Microsoft Store é manual.'
} else {
    Write-Output 'Instalador criado em dist/. O instalador oferece atalho na área de trabalho.'
}
