$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$OutDir = Join-Path $Root "out"
if (-not (Test-Path $OutDir)) { New-Item -ItemType Directory -Path $OutDir | Out-Null }

$JavacCommand = Get-Command javac -ErrorAction SilentlyContinue
$JavaCommand = Get-Command java -ErrorAction SilentlyContinue
if (-not $JavacCommand -or -not $JavaCommand) {
    if (-not $env:JAVA_HOME) {
        throw "Java JDK 17 or newer is required. Install a JDK and set JAVA_HOME, or add its bin folder to PATH."
    }
    $Javac = Join-Path $env:JAVA_HOME "bin\javac.exe"
    $Java = Join-Path $env:JAVA_HOME "bin\java.exe"
    if (-not (Test-Path $Javac) -or -not (Test-Path $Java)) { throw "JAVA_HOME does not point to a valid JDK: $env:JAVA_HOME" }
} else {
    $Javac = $JavacCommand.Source
    $Java = $JavaCommand.Source
}

$Sources = Get-ChildItem -Path (Join-Path $Root "src"), (Join-Path $Root "test") -Recurse -Filter "*.java" | ForEach-Object { $_.FullName }
Write-Host "Compiling $($Sources.Count) Java files..."
& $Javac -d $OutDir $Sources
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Running DsaVerificationTest..."
& $Java -cp $OutDir com.bikerush.DsaVerificationTest
exit $LASTEXITCODE
