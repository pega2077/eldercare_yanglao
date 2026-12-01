[CmdletBinding()]
param(
  [string]$Server = "139.224.74.241",
  [string]$User = "root",
  [string]$RemoteDir = "/opt/yanglao",
  [int]$WebPort = 8080,
  [string]$PublicHost = "yanglao.pegamob.com"
)

$ErrorActionPreference = "Stop"
if (Get-Variable PSNativeCommandUseErrorActionPreference -ErrorAction SilentlyContinue) {
  $PSNativeCommandUseErrorActionPreference = $false
}

function Test-KeyLogin {
  param([string[]]$IdentityArgs)
  & ssh @IdentityArgs -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=15 "$User@$Server" "true"
  return $LASTEXITCODE -eq 0
}

function Get-SshArgs {
  param([string]$IdentityFile)
  $sshArgs = @(
    "-o", "BatchMode=yes",
    "-o", "StrictHostKeyChecking=accept-new",
    "-o", "ServerAliveInterval=30",
    "-o", "ServerAliveCountMax=120"
  )
  if ($IdentityFile) {
    $sshArgs = @("-i", $IdentityFile, "-o", "IdentitiesOnly=yes") + $sshArgs
  }
  return $sshArgs
}

function Install-PoshSsh {
  if (Get-Module -ListAvailable -Name Posh-SSH) {
    Import-Module Posh-SSH -Force
    return
  }
  if (-not (Get-PackageProvider -Name NuGet -ListAvailable -ErrorAction SilentlyContinue)) {
    Install-PackageProvider -Name NuGet -MinimumVersion 2.8.5.201 -Force -Scope CurrentUser | Out-Null
  }
  $repo = Get-PSRepository -Name PSGallery
  if ($repo.InstallationPolicy -ne "Trusted") {
    Set-PSRepository -Name PSGallery -InstallationPolicy Trusted
  }
  Install-Module -Name Posh-SSH -Scope CurrentUser -Force -AllowClobber
  Import-Module Posh-SSH -Force
}

function New-DeployKey {
  $sshDir = Join-Path $env:USERPROFILE ".ssh"
  if (-not (Test-Path $sshDir)) {
    New-Item -ItemType Directory -Path $sshDir | Out-Null
  }
  $keyPath = Join-Path $sshDir "id_ed25519_yanglao"
  $pubPath = "$keyPath.pub"
  if (-not (Test-Path $pubPath)) {
    $proc = New-Object System.Diagnostics.Process
    $proc.StartInfo.FileName = "ssh-keygen"
    $proc.StartInfo.Arguments = "-t ed25519 -f `"$keyPath`" -q -N `"`" -C yanglao-deploy"
    $proc.StartInfo.UseShellExecute = $false
    $proc.Start() | Out-Null
    $proc.WaitForExit()
    if ($proc.ExitCode -ne 0 -or -not (Test-Path $pubPath)) {
      throw "ssh-keygen 失败"
    }
  }
  return $keyPath
}

function Install-DeployPublicKey {
  param([string]$PublicKeyPath)
  if (-not $env:YANGLAO_SSH_PASSWORD) {
    throw "无法使用 SSH 密钥登录。请设置环境变量 YANGLAO_SSH_PASSWORD 后重试。"
  }
  Install-PoshSsh
  $publicKey = (Get-Content -Raw $PublicKeyPath).Trim()
  $secure = ConvertTo-SecureString $env:YANGLAO_SSH_PASSWORD -AsPlainText -Force
  $credential = New-Object System.Management.Automation.PSCredential($User, $secure)
  $session = New-SSHSession -ComputerName $Server -Credential $credential -AcceptKey -Force -ConnectionTimeout 30
  if (-not $session) {
    throw "SSH 登录失败"
  }
  $remoteCmd = "mkdir -p ~/.ssh && chmod 700 ~/.ssh && touch ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys && grep -qxF '$publicKey' ~/.ssh/authorized_keys || echo '$publicKey' >> ~/.ssh/authorized_keys"
  try {
    $result = Invoke-SSHCommand -SessionId $session.SessionId -Command $remoteCmd -TimeOut 60
    if ($result.ExitStatus -ne 0) {
      $detail = ($result.Error -join "`n")
      throw "写入公钥失败: $detail"
    }
  }
  finally {
    Remove-SSHSession -SessionId $session.SessionId | Out-Null
  }
}

$root = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $root

$dirty = & git status --porcelain
if ($dirty) {
  throw "工作区有未提交改动，请先提交后再发布。"
}

$revision = (& git rev-parse --short HEAD).Trim()
Write-Host "发布提交 $revision 到 $User@$Server"

$archive = Join-Path $env:TEMP "yanglao-deploy.tar"
if (Test-Path $archive) {
  Remove-Item $archive -Force
}
& git archive --format=tar -o $archive HEAD
if ($LASTEXITCODE -ne 0) {
  throw "git archive 失败"
}

if (-not (Get-Command ssh -ErrorAction SilentlyContinue)) {
  throw "未找到 ssh 客户端。请安装 Windows OpenSSH 客户端后重试。"
}

$dedicatedKey = Join-Path $env:USERPROFILE ".ssh\id_ed25519_yanglao"
$identity = $null
$authenticated = $false
if (Test-Path "$dedicatedKey.pub") {
  if (Test-KeyLogin -IdentityArgs (Get-SshArgs -IdentityFile $dedicatedKey)) {
    $identity = $dedicatedKey
    $authenticated = $true
  }
}
if (-not $authenticated) {
  if (Test-KeyLogin -IdentityArgs (Get-SshArgs -IdentityFile $null)) {
    $authenticated = $true
  }
}
if (-not $authenticated) {
  $identity = New-DeployKey
  Install-DeployPublicKey -PublicKeyPath "$identity.pub"
  if (-not (Test-KeyLogin -IdentityArgs (Get-SshArgs -IdentityFile $identity))) {
    throw "公钥已写入，但仍无法使用密钥登录。"
  }
  Write-Host "已改用本机部署公钥登录。"
}

$sshArgs = Get-SshArgs -IdentityFile $identity

$scpArgs = $sshArgs + @($archive, "${User}@${Server}:/tmp/yanglao-deploy.tar")
& scp @scpArgs
if ($LASTEXITCODE -ne 0) {
  throw "上传源码包失败"
}

$origin = "https://${PublicHost},http://${PublicHost}"
$remote = "mkdir -p '$RemoteDir' && tar -xf /tmp/yanglao-deploy.tar -C '$RemoteDir' && rm -f /tmp/yanglao-deploy.tar && PUBLIC_ORIGIN='$origin' WEB_PORT='$WebPort' sh '$RemoteDir/scripts/remote-up.sh'"
& ssh @sshArgs "$User@$Server" $remote
if ($LASTEXITCODE -ne 0) {
  throw "远程发布失败"
}

Write-Host "发布完成: https://$PublicHost"
