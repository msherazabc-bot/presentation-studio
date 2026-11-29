$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
$compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
if (!(Test-Path -LiteralPath $compiler)) { throw 'Build on Windows with .NET Framework 4.x installed.' }
$out = Join-Path $repo 'outputs/windows-portable'
if (Test-Path -LiteralPath $out) { throw 'Output folder already exists. Move it aside before creating a fresh release.' }
New-Item -ItemType Directory -Path $out | Out-Null
$source = Join-Path $repo 'desktop\StudioLauncher.cs'
$executable = Join-Path $out 'Presentation Studio.exe'
& $compiler /nologo /target:winexe /platform:anycpu /optimize+ /r:System.Windows.Forms.dll /r:System.Drawing.dll "/out:$executable" $source
if ($LASTEXITCODE -ne 0) { throw 'Launcher compilation failed.' }
# Explicit allowlist: never package the checkout, .env files, runtime secrets or user data.
Copy-Item -LiteralPath "$repo/public" -Destination "$out/public" -Recurse
Copy-Item -LiteralPath "$repo/docs" -Destination "$out/docs" -Recurse
Copy-Item -LiteralPath "$repo/desktop/READ-ME-FIRST.txt" -Destination $out
Copy-Item -LiteralPath "$repo/THIRD-PARTY-NOTICES.md" -Destination $out
Copy-Item -LiteralPath "$repo/SECURITY.md" -Destination $out
Copy-Item -LiteralPath "$repo/README.md" -Destination $out
Copy-Item -LiteralPath "$repo/package.json" -Destination $out
Copy-Item -LiteralPath "$repo/pnpm-lock.yaml" -Destination $out
# Retain installed upstream dependency licences, including bundled exporter dependencies.
$store = Join-Path $repo 'node_modules/.pnpm'
if (!(Test-Path -LiteralPath $store)) { throw 'Run pnpm install before building to collect dependency licences.' }
& node "$repo/scripts/collect-windows-licenses.mjs" $store "$out/licenses"
if ($LASTEXITCODE -ne 0) { throw 'Licence collection failed.' }
New-Item -ItemType Directory -Path "$out/scripts/vite", "$out/vendor" -Force | Out-Null
Copy-Item -LiteralPath "$repo/scripts/vite/sites-vite-plugin.LICENSE" -Destination "$out/scripts/vite"
Copy-Item -LiteralPath "$repo/vendor/shadcn-tailwind-4.13.0.LICENSE.md" -Destination "$out/vendor"
$zip = Join-Path $repo 'outputs/Presentation-Studio-Windows.zip'
Compress-Archive -LiteralPath $out -DestinationPath $zip -CompressionLevel Optimal
$hash = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant()
Set-Content -LiteralPath "$zip.sha256" -Value "$hash  Presentation-Studio-Windows.zip" -Encoding ascii
Write-Output $zip
Write-Output "SHA256: $hash"
