$ErrorActionPreference = "Stop"
$Root = $PSScriptRoot

Write-Host "Starting BIKE RUSH Java DSA Server (port 8080)..."
$JavaJob = Start-Process -FilePath "powershell" -ArgumentList "-ExecutionPolicy Bypass -File `"$Root\java-dsa\scripts\run-server.ps1`"" -PassThru

Write-Host "Starting BIKE RUSH Frontend Server (port 3000)..."
$NodeJob = Start-Process -FilePath "node" -ArgumentList "`"$Root\frontend\server.js`"" -WorkingDirectory "$Root\frontend" -PassThru

Write-Host "Servers launched!"
Write-Host "  Frontend: http://localhost:3000"
Write-Host "  Java API: http://localhost:8080/api/health"
Write-Host "Press Ctrl+C or close the launched windows to stop."
Wait-Process -Id $JavaJob.Id, $NodeJob.Id
