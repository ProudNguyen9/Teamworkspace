# Chạy demo Giai đoạn 0: build image -> chạy QEMU -> chạy bridge
# Dùng: powershell -File iot/run-phase0.ps1
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent) 2>$null
if (-not (Test-Path 'iot')) { Set-Location $PSScriptRoot }
Set-Location iot

Write-Host '== Build image dntu/iot-sim:phase0 ==' -ForegroundColor Cyan
docker build -f emulator/Dockerfile -t dntu/iot-sim:phase0 .

docker rm -f iot-sim 2>$null | Out-Null
Write-Host '== Start QEMU emulator ==' -ForegroundColor Cyan
docker run --rm -d --name iot-sim -p 4321:4321 -p 5555:5555 -p 4444:4444 dntu/iot-sim:phase0

Write-Host '== Start SimBridge tai http://localhost:5900 ==' -ForegroundColor Cyan
Set-Location bridge
dotnet run
