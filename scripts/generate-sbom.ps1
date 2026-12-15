param(
  [string]$PythonPath = ".venv\Scripts\python.exe",
  [string]$ArtifactsPath = "dist"
)

$ErrorActionPreference = "Stop"
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$resolvedPython = Join-Path $projectRoot $PythonPath
$resolvedArtifacts = Join-Path $projectRoot $ArtifactsPath
$outputDirectory = Join-Path $projectRoot ".build\sbom"

if (-not (Test-Path -LiteralPath $resolvedPython -PathType Leaf)) {
  throw "Python não encontrado em '$PythonPath'. Instale pip-audit no ambiente do projeto."
}
if (-not (Test-Path -LiteralPath $resolvedArtifacts -PathType Container)) {
  throw "Pasta de artefatos '$ArtifactsPath' não encontrada. Gere os instaladores primeiro."
}
New-Item -ItemType Directory -Path $outputDirectory -Force | Out-Null

$nodeSbom = Join-Path $outputDirectory "scribaows-node.cdx.json"
$pythonSbom = Join-Path $outputDirectory "scribaows-python.cdx.json"
$checksums = Join-Path $outputDirectory "SHA256SUMS.json"

$npmOutput = & npm sbom --sbom-format cyclonedx
if ($LASTEXITCODE -ne 0) { throw "Não foi possível gerar o SBOM npm: $npmOutput" }
[IO.File]::WriteAllText($nodeSbom, ($npmOutput -join [Environment]::NewLine), [Text.UTF8Encoding]::new($false))

& $resolvedPython -m pip_audit -r (Join-Path $projectRoot "requirements.txt") --format cyclonedx-json --output $pythonSbom
if ($LASTEXITCODE -ne 0) { throw "Não foi possível gerar o SBOM Python." }

$package = Get-Content -LiteralPath (Join-Path $projectRoot "package.json") -Raw | ConvertFrom-Json
$expectedNames = @(
  "ScribaOWS-Setup-$($package.version)-x64.exe",
  "ScribaOWS-Setup-$($package.version)-x64.exe.blockmap",
  "ScribaOWS $($package.version).appx"
)
$artifactFiles = Get-ChildItem -LiteralPath $resolvedArtifacts -File |
  Where-Object { $expectedNames -contains $_.Name }
if (-not ($artifactFiles | Where-Object { $_.Name -like "ScribaOWS-Setup-*.exe" }) -or
    -not ($artifactFiles | Where-Object { $_.Name -like "ScribaOWS *.appx" })) {
  throw "Não foram encontrados o EXE e o AppX da versão $($package.version) em '$ArtifactsPath'."
}
$hashes = $artifactFiles |
  Get-FileHash -Algorithm SHA256 |
  Select-Object @{ Name = "arquivo"; Expression = { $_.Path.Substring($resolvedArtifacts.Length).TrimStart('\', '/') } }, Algorithm, Hash
[IO.File]::WriteAllText($checksums, ($hashes | ConvertTo-Json -Depth 3), [Text.UTF8Encoding]::new($false))
Write-Output "SBOMs e hashes salvos em .build\sbom. Revise-os antes de distribuir."
