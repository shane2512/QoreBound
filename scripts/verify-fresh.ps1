param([switch]$PrepareOnly)

$ErrorActionPreference = 'Stop'
$source = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$snapshot = Join-Path ([IO.Path]::GetTempPath()) ("qorebound-fresh-" + [guid]::NewGuid().ToString('N'))

# Include uncommitted source changes and let Git exclude local dependencies and secrets.
$files = @(git -C $source -c core.quotepath=false ls-files --cached --others --exclude-standard)
if ($LASTEXITCODE -ne 0 -or !$files) { throw 'Could not enumerate the repository source.' }
foreach ($file in ($files | Sort-Object -Unique)) {
    if (($file -ne '.env.example' -and $file -match '(^|/)\.env($|\.)') -or
        $file -match '(^|/)(\.keys|secrets|node_modules|dist|out|cache|coverage|broadcast)(/|$)|\.(key|pem)$') {
        continue
    }
    $inputFile = Join-Path $source $file
    if (!(Test-Path -LiteralPath $inputFile -PathType Leaf)) { continue }
    $outputFile = Join-Path $snapshot $file
    [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($outputFile))
    Copy-Item -LiteralPath $inputFile -Destination $outputFile
}

$forgeSource = Join-Path $source 'contracts/lib/forge-std/src'
if (!(Test-Path -LiteralPath (Join-Path $forgeSource 'Test.sol'))) {
    throw 'Initialize the Foundry submodule with git submodule update --init --recursive.'
}
$forgeDestination = Join-Path $snapshot 'contracts/lib/forge-std'
[void][IO.Directory]::CreateDirectory($forgeDestination)
Copy-Item -LiteralPath $forgeSource -Destination $forgeDestination -Recurse

Write-Output "Fresh source copy: $snapshot"
if ($PrepareOnly) { return }

Push-Location -LiteralPath $snapshot
try {
    pnpm install --frozen-lockfile
    if ($LASTEXITCODE -ne 0) { throw 'The frozen-lockfile install failed.' }
    pnpm verify --live
    if ($LASTEXITCODE -ne 0) { throw 'Fresh-source verification failed.' }
} finally {
    Pop-Location
}
