param(
    [switch]$EnableNvidia
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$venvPython = Join-Path $repoRoot '.venv\Scripts\python.exe'
$requirements = if ($EnableNvidia) { 'requirements-gpu.txt' } else { 'requirements.txt' }
$requirementsPath = Join-Path $repoRoot $requirements

if (-not (Test-Path -LiteralPath $venvPython)) {
    python -m venv (Join-Path $repoRoot '.venv')
    if ($LASTEXITCODE -ne 0) { throw 'Não foi possível criar o ambiente Python local.' }
}

& $venvPython -m pip install --disable-pip-version-check -r $requirementsPath
if ($LASTEXITCODE -ne 0) { throw 'A instalação do mecanismo local falhou.' }

Write-Output 'Dependências locais instaladas. Nenhum arquivo de mídia foi aberto ou enviado.'
