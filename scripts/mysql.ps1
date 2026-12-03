$dbState = Join-Path $runtime 'mysql-owner.txt'
$composeFile = Join-Path $projectDir 'compose.yaml'
function Stop-ProjectDatabase {
    if (!(Test-Path -LiteralPath $dbState)) { return }
    $cid = (Get-Content -LiteralPath $dbState -Raw).Trim()
    if ($cid -notmatch '^[0-9a-f]{64}$') { throw 'MySQL 기동 기록을 확인한다.' }
    $ids = @(docker ps -aq --no-trunc --filter 'label=com.docker.compose.project=network-learning' --filter 'label=com.docker.compose.service=mysql')
    if ($LASTEXITCODE) { throw 'Docker Desktop을 실행하고 실습 종료.cmd를 다시 연다.' }
    if ($cid -in $ids) {
        docker stop $cid | Out-Null
        if ($LASTEXITCODE) { throw '프로젝트 MySQL 종료에 실패했다. Docker 상태를 확인한다.' }
    }
    Remove-Item -LiteralPath $dbState
}
function Start-ProjectDatabase {
    if (!(Get-Command docker.exe -ErrorAction SilentlyContinue)) { throw 'Docker Desktop을 설치하고 실행한다.' }
    docker info --format '{{.ServerVersion}}' | Out-Null
    if ($LASTEXITCODE) { throw 'Docker Desktop을 실행하고 Linux 엔진이 준비되면 다시 시작한다.' }
    $argsCompose = @('compose','--project-name','network-learning','--env-file',$configFile,'-f',$composeFile)
    $before = docker @argsCompose ps -q mysql
    if ($LASTEXITCODE) { throw 'Docker Compose와 .env 설정을 확인한다.' }
    if (!$before) {
        Check-Port $config.DB_PORT
        Write-Host 'MySQL 이미지와 데이터 볼륨을 준비한다. 첫 실행은 다운로드에 시간이 걸린다.'
        docker @argsCompose up -d mysql
        if ($LASTEXITCODE) { throw "MySQL 기동 실패. Docker Desktop과 포트 $($config.DB_PORT)를 확인한다." }
        $cid = docker @argsCompose ps -aq mysql
        $fullId = docker inspect --format '{{.Id}}' $cid
        if ($LASTEXITCODE -or !$fullId) { throw 'MySQL 컨테이너 ID를 확인할 수 없다.' }
        Set-Content -LiteralPath $dbState -Value $fullId
        $script:dbStarted = $true
    }
    $cid = docker @argsCompose ps -aq mysql
    Write-Host 'MySQL에서 실습 계정의 쿼리 응답을 기다린다.'
    for ($n=0;$n -lt 120;$n++) {
        $health = docker inspect --format '{{.State.Health.Status}}' $cid
        if ($health -eq 'healthy') { return }
        if ($LASTEXITCODE -or $health -eq 'unhealthy') { break }
        Start-Sleep -Seconds 1
    }
    throw 'MySQL이 준비되지 않았다. 기존 볼륨을 쓰는 경우 .env의 계정·암호·DB 이름이 최초 설정과 같은지 확인한다.'
}
