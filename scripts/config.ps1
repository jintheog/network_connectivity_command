$projectDir = Split-Path -Parent $PSScriptRoot
$configFile = Join-Path $projectDir '.env'
if (!(Test-Path -LiteralPath $configFile)) {
    $template = [IO.File]::ReadAllText((Join-Path $projectDir '.env.example'))
    foreach ($token in 'GENERATE_APP_PASSWORD','GENERATE_ROOT_PASSWORD') {
        $bytes = New-Object byte[] 32
        $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
        try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
        $template = $template.Replace($token,[Convert]::ToBase64String($bytes))
    }
    $stream = [IO.File]::Open($configFile,'CreateNew','Write','None')
    try { $bytes = [Text.Encoding]::UTF8.GetBytes($template); $stream.Write($bytes,0,$bytes.Length) }
    finally { $stream.Dispose() }
}
$config = @{}
foreach ($row in Get-Content -LiteralPath $configFile -Encoding UTF8) {
    if ($row.Trim() -match '^(#|$)') { continue }
    if ($row -notmatch '^\s*(BACKEND_PORT|FRONTEND_PORT|DB_MODE|DB_HOST|DB_PORT|DB_NAME|DB_USERNAME|DB_PASSWORD|MYSQL_ROOT_PASSWORD)\s*=(.*)$') { throw '.env의 설정 이름을 .env.example과 대조한다.' }
    $config[$Matches[1]]=$Matches[2].Trim()
}
foreach ($key in 'BACKEND_PORT','FRONTEND_PORT','DB_PORT') {
    if ($config[$key] -notmatch '^\d{1,5}$' -or [int]$config[$key] -notin (1..65535)) { throw "$key 설정에 1~65535 사이의 포트를 입력한다." }
}
if ($config.DB_MODE -notin 'compose','external') { throw '.env에서 DB_MODE를 compose 또는 external로 지정한다.' }
if (!$config.DB_PASSWORD -or $config.DB_PASSWORD -eq 'GENERATE_APP_PASSWORD' -or $config.DB_USERNAME -eq 'root' -or !$config.DB_USERNAME) { throw '.env에서 전용 DB 계정과 비밀번호를 지정한다.' }
if ($config.DB_HOST -notmatch '^[a-zA-Z0-9.-]+$' -or $config.DB_NAME -notmatch '^\w+$') { throw 'DB_HOST 또는 DB_NAME을 확인한다.' }
if ($config.DB_MODE -eq 'compose' -and (!$config.MYSQL_ROOT_PASSWORD -or $config.DB_HOST -notin 'localhost','127.0.0.1')) { throw 'compose 모드의 로컬 DB 주소와 관리자 초기 설정을 확인한다.' }
if ($config.BACKEND_PORT -eq $config.FRONTEND_PORT) { throw '두 서버에는 서로 다른 포트를 지정한다.' }
$env:BACKEND_PORT = $config.BACKEND_PORT
$env:FRONTEND_PORT = $config.FRONTEND_PORT
function Set-DatabaseEnvironment([switch]$Clear) {
    foreach ($key in 'DB_HOST','DB_PORT','DB_NAME','DB_USERNAME','DB_PASSWORD') {
        $value = if (!$Clear) { $config[$key] }
        [Environment]::SetEnvironmentVariable($key,$value,'Process')
    }
}
