param([ValidateSet('start','stop')] [string]$Action='start')
$ErrorActionPreference = 'Stop'
$projectDir = Split-Path -Parent $PSScriptRoot
$runtime = Join-Path $projectDir '.runtime'
$null = New-Item -ItemType Directory -Force -Path $runtime
$stateFile = Join-Path $runtime 'servers.json'
$owned = @()
$started = @()
$exitStatus = 0
. "$PSScriptRoot\mysql.ps1"
$dbStarted = $false
function Save-State {
    $tmp = "$stateFile.tmp"
    ConvertTo-Json -InputObject @($script:owned) | Set-Content -Encoding UTF8 -LiteralPath $tmp
    Move-Item -Force -LiteralPath $tmp -Destination $stateFile
}
function Owned-Process($entry) {
    $proc = Get-Process -Id $entry.pid -ErrorAction SilentlyContinue
    if ($proc -and $proc.StartTime.ToUniversalTime().Ticks.ToString() -eq $entry.created) { return $proc }
}
function Stop-Owned($entry) {
    $proc = Owned-Process $entry
    if ($proc) {
        & taskkill.exe /PID $proc.Id /T /F | Out-Null
        if (!$proc.WaitForExit(5000)) { throw "종료하지 못했다. PID $($proc.Id)를 확인한다." }
    }
}
function Response-Ready($role,$port) {
    try {
        $url = "http://127.0.0.1:$port"
        if ($role -eq 'backend') { return (Invoke-RestMethod "$url/api/health" -TimeoutSec 2).app -eq 'network-learning-ssh' }
        return (Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 2).Content.Contains('content="network-learning-ssh"')
    } catch { return $false }
}
function Check-Port($port) {
    $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,[int]$port)
    try { $listener.Server.ExclusiveAddressUse=$true; $listener.Start() }
    catch { throw "$port 포트를 사용할 수 없다. 다른 프로그램의 포트를 확인하거나 .env에서 포트를 변경한다." }
    finally { $listener.Stop() }
}
function Launch($role,$exe,$arguments,$dir,$port) {
    $proc = Start-Process -FilePath $exe -ArgumentList $arguments -WorkingDirectory $dir -PassThru -WindowStyle Hidden -RedirectStandardOutput "$runtime\$role.log" -RedirectStandardError "$runtime\$role-error.log"
    $entry = [pscustomobject]@{role=$role;pid=$proc.Id;created=$proc.StartTime.ToUniversalTime().Ticks.ToString();port=$port}
    $script:started += $entry
    $script:owned += $entry
    Save-State
    for ($n=0;$n -lt 120;$n++) {
        if ($proc.HasExited) { throw "$role 서버가 시작 중 종료됐다. $runtime 의 로그를 확인한다." }
        if (Response-Ready $role $port) { return }
        Start-Sleep -Milliseconds 500
    }
    throw "$role 서버가 응답하지 않는다. $runtime 의 로그를 확인한다."
}
function Open-App {
    $url = "http://127.0.0.1:$env:FRONTEND_PORT"
    if ((Invoke-RestMethod "$url/api/health" -TimeoutSec 5).app -ne 'network-learning-ssh') { throw '프론트엔드에서 기록 API에 연결하지 못했다.' }
    Write-Host "준비됐다. $url"
    Start-Process $url
}
try {
    try { $guard = [IO.File]::Open((Join-Path $runtime 'launcher.lock'),'OpenOrCreate','ReadWrite','None') }
    catch { throw '다른 실행 창에서 시작 또는 종료 중이다. 준비가 끝날 때까지 기다린다.' }
    if (Test-Path -LiteralPath $stateFile) {
        $owned = @(Get-Content -Raw -Encoding UTF8 -LiteralPath $stateFile | ConvertFrom-Json | ForEach-Object { $_ } | Where-Object { $_ -and (Owned-Process $_) })
    }
    if ($Action -eq 'stop') {
        foreach ($entry in $owned) { Stop-Owned $entry }
        $owned=@(); Save-State
        Stop-ProjectDatabase
        Write-Host '실습을 종료했다. 저장한 기록은 다음 실행에서 이어 볼 수 있다.'
    } else {
        . "$PSScriptRoot\config.ps1"
        $front = Join-Path $projectDir 'frontend'
        $back = Join-Path $projectDir 'backend'
        $existing = @{}
        foreach ($role in 'backend','frontend') {
            $port = if ($role -eq 'backend') {$env:BACKEND_PORT} else {$env:FRONTEND_PORT}
            $entry = $owned | Where-Object role -eq $role
            if ($entry) {
                if ($entry.port -ne $port -or !(Response-Ready $role $port)) { throw '기존 실습 서버의 상태나 포트가 달라졌다. 실습 종료.cmd를 실행한 뒤 다시 시작한다.' }
                $existing[$role]=$true
            } else { Check-Port $port }
        }
        if ($existing.Count -lt 2) {
            if (Test-Path "$env:ProgramFiles\nodejs\node.exe") { $env:Path += ";$env:ProgramFiles\nodejs" }
            $node = (Get-Command node.exe -ErrorAction SilentlyContinue).Source
            $npm = (Get-Command npm.cmd -ErrorAction SilentlyContinue).Source
            if (!$node -or !$npm -or [version]((& $node --version).TrimStart('v')) -lt [version]'22.12.0') { throw 'Node.js 22.12 이상과 npm을 설치한 뒤 다시 실행한다.' }
            $npmVersion = & $npm --version
            if ($LASTEXITCODE -ne 0 -or !$npmVersion -or [version]$npmVersion -lt [version]'9.0.0') { throw 'npm 9 이상을 설치한 뒤 다시 실행한다.' }
            if ($env:JAVA_HOME) { $env:Path="$env:JAVA_HOME\bin;$env:Path" }
            $javac = (Get-Command javac.exe -ErrorAction SilentlyContinue).Source
            $java = (Get-Command java.exe -ErrorAction SilentlyContinue).Source
            if (!$java -or !$javac -or (& $javac -version) -notmatch '^javac 21\.') { throw 'Java 21 JDK를 설치하고 JAVA_HOME을 설치 폴더로 지정한다.' }
        }
        if ($config.DB_MODE -eq 'compose') {
            Set-DatabaseEnvironment
            $env:MYSQL_ROOT_PASSWORD = $config.MYSQL_ROOT_PASSWORD
            try { Start-ProjectDatabase } finally {
                Set-DatabaseEnvironment -Clear
                [Environment]::SetEnvironmentVariable('MYSQL_ROOT_PASSWORD',$null,'Process')
            }
        } else { Write-Host '기존 MySQL은 실행 중인 서비스를 사용한다.' }
        if (!$existing.backend) {
            Write-Host '백엔드를 준비한다. 첫 실행은 Gradle과 라이브러리 다운로드에 시간이 걸린다.'
            Push-Location -LiteralPath $back
            try { & .\gradlew.bat bootJar --console=plain; if ($LASTEXITCODE) { throw 'Gradle 빌드가 실패했다. 위 오류와 인터넷 연결, Java 21 설치를 확인한다.' } }
            finally { Pop-Location }
            Copy-Item -LiteralPath "$back/build/libs/learning.jar" -Destination "$runtime/learning.jar" -Force
            Set-DatabaseEnvironment
            try { Launch backend $java '-jar learning.jar' $runtime $env:BACKEND_PORT }
            catch { throw "기록 API 시작 실패. MySQL 주소·포트·전용 계정 암호와 권한을 확인한다. $($_.Exception.Message)" }
            finally { Set-DatabaseEnvironment -Clear }
        }
        if (!$existing.frontend) {
            Push-Location -LiteralPath $front
            try {
                $hash=(Get-FileHash package-lock.json).Hash
                $stamp='node_modules/.learning-lock'
                if (!(Test-Path 'node_modules/vite/bin/vite.js') -or !(Test-Path $stamp) -or (Get-Content $stamp) -ne $hash) {
                    Write-Host '잠금 파일을 기준으로 프론트엔드 라이브러리를 설치한다.'
                    & $npm ci --no-audit --no-fund
                    if ($LASTEXITCODE) { throw 'npm 설치가 실패했다. 위 오류와 인터넷 연결을 확인한다.' }
                    Set-Content $stamp $hash
                }
            } finally { Pop-Location }
            Write-Host '학습 화면과 기록 API의 응답을 확인한다.'
            Launch frontend $node 'node_modules/vite/bin/vite.js' $front $env:FRONTEND_PORT
        }
        Open-App
    }
} catch {
    Write-Host "실행 안내 · $($_.Exception.Message)" -ForegroundColor Yellow
    foreach ($entry in $started) { Stop-Owned $entry }
    if ($started.Count) { $owned=@($owned | Where-Object { $_ -notin $started });Save-State }
    if ($dbStarted) { Stop-ProjectDatabase }
    $exitStatus=1
} finally {
    if ($guard) { $guard.Dispose() }
}
exit $exitStatus
