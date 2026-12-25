<#
.SYNOPSIS
InsightLog 로컬 원클릭 실행 스크립트 (MySQL + Git 동기화 + Spring Boot + daily/ 자동 적재 + Next.js).

.EXAMPLE
.\scripts\start_local.ps1
.\scripts\start_local.ps1 -NoPull
.\scripts\start_local.ps1 -Prod
#>
param(
    [switch]$NoPull,
    [switch]$NoSync,
    [switch]$Prod,
    [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location $RepoRoot

Write-Host "[1/5] 최신 코드 확인..." -ForegroundColor Cyan
if (-not $NoPull) {
    $dirty = git status --porcelain
    if (-not $dirty) {
        try {
            git pull --ff-only
        } catch {
            Write-Warning "git pull을 건너뜁니다 (오프라인 또는 원격 동기화 불가)."
        }
    } else {
        Write-Warning "커밋되지 않은 변경사항이 있어 git pull을 건너뜁니다."
    }
}

Write-Host "[2/5] MySQL 8.0 기동 (Docker Compose)..." -ForegroundColor Cyan
docker compose up -d --wait
if ($LASTEXITCODE -ne 0) {
    throw "Docker Compose MySQL 기동에 실패했습니다. Docker Desktop 실행 여부를 확인하세요."
}

Write-Host "[3/5] Spring Boot 백엔드 기동 (http://localhost:8080)..." -ForegroundColor Cyan
$backendHealthy = $false
try {
    $resp = Invoke-RestMethod -Uri "http://localhost:8080/api/v1/health" -TimeoutSec 2
    if ($resp.status -eq "OK") { $backendHealthy = $true }
} catch {}

if (-not $backendHealthy) {
    $backendDir = Join-Path $RepoRoot "backend"
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$backendDir'; .\gradlew.bat bootRun"
    Write-Host "  백엔드 준비 대기 중..." -NoNewline
    for ($i = 0; $i -lt 60; $i++) {
        Start-Sleep -Seconds 2
        try {
            $resp = Invoke-RestMethod -Uri "http://localhost:8080/api/v1/health" -TimeoutSec 2
            if ($resp.status -eq "OK") {
                $backendHealthy = $true
                break
            }
        } catch {}
        Write-Host "." -NoNewline
    }
    Write-Host ""
    if (-not $backendHealthy) {
        throw "백엔드가 제한 시간 내에 기동되지 않았습니다. 백엔드 창 로그를 확인하세요."
    }
}
Write-Host "  백엔드 준비 완료." -ForegroundColor Green

Write-Host "[4/5] daily/ 폴더 데일리 칼럼 자동 동기화..." -ForegroundColor Cyan
if (-not $NoSync) {
    $dailyDir = Join-Path $RepoRoot "daily"
    if (Test-Path $dailyDir) {
        python (Join-Path $RepoRoot "scripts\publish_daily.py") --sync-dir $dailyDir --api "http://localhost:8080"
    }
}

Write-Host "[5/5] Next.js 프론트엔드 기동 (http://localhost:3000)..." -ForegroundColor Cyan
$frontendDir = Join-Path $RepoRoot "frontend"
$frontCmd = if ($Prod) {
    "Set-Location '$frontendDir'; npm run build; if (`$LASTEXITCODE -eq 0) { npm run start }"
} else {
    "Set-Location '$frontendDir'; if (-not (Test-Path 'node_modules')) { npm install }; npm run dev"
}
Start-Process powershell -ArgumentList "-NoExit", "-Command", $frontCmd

if (-not $NoBrowser) {
    Start-Sleep -Seconds 3
    Start-Process "http://localhost:3000"
}

Write-Host "InsightLog 로컬 환경 기동 완료! (http://localhost:3000)" -ForegroundColor Green
