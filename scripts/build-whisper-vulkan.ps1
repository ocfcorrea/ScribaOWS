$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$sourceRoot = Join-Path $repoRoot '.build\whisper.cpp'
$buildRoot = Join-Path $repoRoot '.build\whisper-vulkan-build'
$runtimeRoot = Join-Path $repoRoot '.build\whisper-vulkan'
$revision = '96ec4d9823e9d0211944172da35f9f29134af990'
$tag = 'v1.9.6'

Push-Location $repoRoot
try {
    if (-not (Test-Path -LiteralPath $sourceRoot -PathType Container)) {
        & git clone --filter=blob:none --depth 1 --branch $tag https://github.com/ggml-org/whisper.cpp.git $sourceRoot
        if ($LASTEXITCODE -ne 0) { throw 'Não foi possível obter o código oficial whisper.cpp.' }
    }
    $actualRevision = (& git -C $sourceRoot rev-parse HEAD).Trim()
    if ($LASTEXITCODE -ne 0 -or $actualRevision -ne $revision) {
        throw "A revisão local whisper.cpp não corresponde à versão aprovada ($revision). Não vou sobrescrevê-la."
    }

    # Report the vendor/device description (e.g. Radeon or Iris Xe) instead of
    # whisper.cpp's short backend slot name (Vulkan0) in the progress UI.
    $whisperSourcePath = Join-Path $sourceRoot 'src\whisper.cpp'
    $whisperSource = [System.IO.File]::ReadAllText($whisperSourcePath)
    $shortDeviceName = 'const char * dev_name = ggml_backend_dev_name(dev_cur);'
    $fullDeviceDescription = 'const char * dev_name = ggml_backend_dev_description(dev_cur);'
    if ($whisperSource.Contains($shortDeviceName)) {
        $whisperSource = $whisperSource.Replace($shortDeviceName, $fullDeviceDescription)
        [System.IO.File]::WriteAllText($whisperSourcePath, $whisperSource, [System.Text.UTF8Encoding]::new($false))
    } elseif (-not $whisperSource.Contains($fullDeviceDescription)) {
        throw 'Could not apply the Vulkan GPU identification patch to the pinned source.'
    }

    $vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
    if (-not (Test-Path -LiteralPath $vswhere -PathType Leaf)) { throw 'Instale Visual Studio Build Tools com a carga de trabalho de C++.' }
    $vsPath = (& $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath).Trim()
    if ($LASTEXITCODE -ne 0 -or -not $vsPath) { throw 'As ferramentas C++ do Visual Studio não foram encontradas.' }
    $vsDevCmd = Join-Path $vsPath 'Common7\Tools\VsDevCmd.bat'
    if (-not (Test-Path -LiteralPath $vsDevCmd -PathType Leaf)) { throw 'VsDevCmd.bat não foi encontrado na instalação do Visual Studio.' }

    $sdkPath = $env:VULKAN_SDK
    if (-not $sdkPath -or -not (Test-Path -LiteralPath (Join-Path $sdkPath 'Bin\glslc.exe') -PathType Leaf)) {
        $sdkPath = Get-ChildItem -LiteralPath 'C:\VulkanSDK' -Directory -ErrorAction SilentlyContinue |
            Sort-Object { [version]$_.Name } -Descending |
            Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'Bin\glslc.exe') -PathType Leaf } |
            Select-Object -First 1 -ExpandProperty FullName
    }
    if (-not $sdkPath) { throw 'Instale o Vulkan SDK da LunarG antes de compilar.' }

    $cmake = (Get-Command cmake.exe -ErrorAction SilentlyContinue).Source
    if (-not $cmake) {
        $cmake = Join-Path $vsPath 'Common7\IDE\CommonExtensions\Microsoft\CMake\CMake\bin\cmake.exe'
    }
    $ninja = Join-Path $vsPath 'Common7\IDE\CommonExtensions\Microsoft\CMake\Ninja\ninja.exe'
    if (-not (Test-Path -LiteralPath $cmake -PathType Leaf) -or -not (Test-Path -LiteralPath $ninja -PathType Leaf)) {
        throw 'CMake e Ninja não estão disponíveis. Instale CMake e a carga C++ do Visual Studio.'
    }

    New-Item -ItemType Directory -Path $buildRoot -Force | Out-Null
    New-Item -ItemType Directory -Path $runtimeRoot -Force | Out-Null
    $batchPath = Join-Path $buildRoot 'compile-whisper-vulkan.cmd'
    $batch = @"
@echo off
call "$vsDevCmd" -arch=x64 -host_arch=x64 >nul
if errorlevel 1 exit /b 1
set "VULKAN_SDK=$sdkPath"
set "PATH=$sdkPath\Bin;%PATH%"
"$cmake" -S .build\whisper.cpp -B .build\whisper-vulkan-build -G Ninja -DCMAKE_MAKE_PROGRAM="$ninja" -DCMAKE_BUILD_TYPE=Release -DGGML_VULKAN=ON -DGGML_NATIVE=OFF -DGGML_SSE42=OFF -DGGML_AVX=OFF -DGGML_AVX2=OFF -DGGML_BMI2=OFF -DGGML_FMA=OFF -DGGML_F16C=OFF -DGGML_AVX512=OFF -DWHISPER_BUILD_TESTS=OFF -DWHISPER_BUILD_SERVER=OFF -DWHISPER_BUILD_IS_DEV=OFF
if errorlevel 1 exit /b 1
"$cmake" --build .build\whisper-vulkan-build --target whisper-cli --config Release --parallel 8
exit /b %errorlevel%
"@
    [System.IO.File]::WriteAllText($batchPath, $batch, [System.Text.Encoding]::ASCII)
    & $batchPath
    if ($LASTEXITCODE -ne 0) { throw 'A compilação Vulkan do whisper.cpp falhou.' }

    $binaryRoot = Join-Path $buildRoot 'bin'
    $cli = Join-Path $binaryRoot 'whisper-cli.exe'
    if (-not (Test-Path -LiteralPath $cli -PathType Leaf)) { throw 'O executável whisper-cli não foi gerado.' }
    Get-ChildItem -LiteralPath $binaryRoot -File | Where-Object { $_.Extension -in @('.exe', '.dll') } |
        Copy-Item -Destination $runtimeRoot -Force

    $loader = Join-Path $sdkPath 'Bin\vulkan-1.dll'
    if (-not (Test-Path -LiteralPath $loader -PathType Leaf)) { $loader = Join-Path $env:SystemRoot 'System32\vulkan-1.dll' }
    if (-not (Test-Path -LiteralPath $loader -PathType Leaf)) { throw 'O loader Vulkan redistribuível não foi encontrado.' }
    Copy-Item -LiteralPath $loader -Destination (Join-Path $runtimeRoot 'vulkan-1.dll') -Force

    $crt = Get-ChildItem (Join-Path $vsPath 'VC\Redist\MSVC') -Recurse -Filter 'msvcp140.dll' -ErrorAction SilentlyContinue |
        Where-Object { $_.FullName -match '\\x64\\Microsoft\.VC\d+\.CRT\\msvcp140\.dll$' } |
        Sort-Object FullName -Descending | Select-Object -First 1
    if (-not $crt) { throw 'O runtime redistribuível do Visual C++ x64 não foi encontrado.' }
    Get-ChildItem -LiteralPath $crt.DirectoryName -Filter '*.dll' | Copy-Item -Destination $runtimeRoot -Force
    Copy-Item -LiteralPath (Join-Path $sourceRoot 'LICENSE') -Destination (Join-Path $runtimeRoot 'LICENSE-whisper.cpp.txt') -Force
    Write-Output "Backend Vulkan pronto em $runtimeRoot (whisper.cpp $tag, revisão $revision)."
}
finally {
    Pop-Location
}
