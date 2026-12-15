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

$hashes = Get-ChildItem -LiteralPath $resolvedArtifacts -File -Recurse |
  Get-FileHash -Algorithm SHA256 |
  Select-Object @{ Name = "arquivo"; Expression = { $_.Path.Substring($resolvedArtifacts.Length).TrimStart('\', '/') } }, Algorithm, Hash
[IO.File]::WriteAllText($checksums, ($hashes | ConvertTo-Json -Depth 3), [Text.UTF8Encoding]::new($false))
Write-Output "SBOMs e hashes salvos em .build\sbom. Revise-os antes de distribuir."
