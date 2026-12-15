<#
  Fan-game local launcher (2026-12-05).

  Pulls + builds the server and client, starts the local server (port 8000) and
  the client file server (port 8080), then opens one Brave window per profile,
  each auto-logged-in as its tester account.

  Usage (normally via the Desktop .bat wrappers):
    launch-local.ps1 -Profiles porygon
    launch-local.ps1 -Profiles porygon,rotom
    launch-local.ps1 -Profiles porygon -SkipBuild     # just relaunch, no pull/build

  Profiles map to:
    - an isolated browser profile folder under C:\ShowdownProfiles\ (keeps each
      account's cookies/teams separate)
    - an entry in the client's gitignored config\testclient-key.js
      (SHOWDOWN_AUTO_LOGINS) holding that account's username + password.
#>
param(
	[string[]]$Profiles = @('porygon'),
	[switch]$SkipBuild
)
$ErrorActionPreference = 'Stop'

# -------- settings --------
$ServerDir   = (Resolve-Path "$PSScriptRoot\..\..").Path
$ClientDir   = Join-Path (Split-Path $ServerDir -Parent) 'pokemon-showdown-client'
$ServerPort  = 8000
$ClientPort  = 8080
$ProfileRoot = 'C:\ShowdownProfiles'
$ProfileDirs = @{ porygon = 'TesterPorygon'; rotom = 'TesterRotom' }
$Browser     = 'C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe'
# --------------------------

# "-Profiles porygon,rotom" arrives as one string when run via -File; split it.
$Profiles = @($Profiles | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim().ToLower() } | Where-Object { $_ })
foreach ($p in $Profiles) {
	if (-not $ProfileDirs.ContainsKey($p)) { throw "Unknown profile '$p'. Known: $($ProfileDirs.Keys -join ', ')" }
}
if (-not (Test-Path $Browser)) { throw "Browser not found at $Browser (edit `$Browser in $PSCommandPath)" }
if (-not (Test-Path "$ClientDir\config\testclient-key.js")) {
	Write-Warning "No $ClientDir\config\testclient-key.js - windows will open but won't auto-login."
}

function Write-Step($text) { Write-Host ''; Write-Host "=== $text ===" -ForegroundColor Cyan }

function Stop-PortListener($port) {
	Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
		Select-Object -ExpandProperty OwningProcess -Unique |
		ForEach-Object { Write-Host "Stopping old process $_ on port $port"; Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue }
}

function Wait-Port($port, $seconds) {
	$deadline = (Get-Date).AddSeconds($seconds)
	while ((Get-Date) -lt $deadline) {
		$c = New-Object Net.Sockets.TcpClient
		try { $c.Connect('127.0.0.1', $port); $c.Close(); return $true } catch { Start-Sleep -Milliseconds 500 } finally { $c.Dispose() }
	}
	return $false
}

function Invoke-Checked($what, [scriptblock]$cmd) {
	& $cmd
	if ($LASTEXITCODE -ne 0) { throw "$what failed (exit code $LASTEXITCODE). See the output above." }
}

Write-Step 'Stopping any previous local server / client'
Stop-PortListener $ServerPort
Stop-PortListener $ClientPort

if (-not $SkipBuild) {
	Write-Step 'Server: pull + build'
	Push-Location $ServerDir
	try {
		Invoke-Checked 'Server git pull' { git pull --ff-only }
		Invoke-Checked 'Server build' { node build }
	} finally { Pop-Location }

	Write-Step 'Client: pull + full build'
	Push-Location $ClientDir
	try {
		Invoke-Checked 'Client git pull' { git pull --ff-only }
		Invoke-Checked 'Client build' { node build full }
	} finally { Pop-Location }
}

# The client's data (teambuilder, tooltips) is built from the server fork ON GITHUB, while the running
# server uses this local folder. Warn when they can differ: local changes that aren't committed + pushed.
function Get-UnpushedNote($dir, $label) {
	$dirty = @(git -C $dir status --porcelain 2>$null).Count
	$ahead = 0
	$count = git -C $dir rev-list --count '@{u}..HEAD' 2>$null
	if ($LASTEXITCODE -eq 0) { $ahead = [int]$count }
	if ($dirty -or $ahead) { return "$label has $dirty uncommitted file(s) and $ahead unpushed commit(s)." }
	return $null
}
$notes = @((Get-UnpushedNote $ServerDir 'Server'), (Get-UnpushedNote $ClientDir 'Client')) | Where-Object { $_ }
if ($notes) {
	Write-Step 'WARNING: local changes not on GitHub'
	$notes | ForEach-Object { Write-Host $_ -ForegroundColor Yellow }
	Write-Host 'Client data is built from GitHub, so unpushed SERVER changes will run on the server but' -ForegroundColor Yellow
	Write-Host 'NOT show in the teambuilder/tooltips. Commit + push, then relaunch.' -ForegroundColor Yellow
}

Write-Step "Starting server (port $ServerPort) and client (port $ClientPort)"
Start-Process cmd -ArgumentList '/k', "title Showdown Server && cd /d `"$ServerDir`" && node pokemon-showdown $ServerPort"
Start-Process cmd -ArgumentList '/k', "title Showdown Client && cd /d `"$ClientDir`" && node build-tools\fangame-dev-server.js $ClientPort"
# fangame-dev-server.js (client repo): static files with caching off + login relay to play.pokemonshowdown.com,
# bound to 127.0.0.1 so only this PC can reach the client files (config\testclient-key.js holds passwords).

if (-not (Wait-Port $ClientPort 60)) { throw "Client file server never came up on port $ClientPort. Check the 'Showdown Client' window." }
if (-not (Wait-Port $ServerPort 90)) { throw "Server never came up on port $ServerPort. Check the 'Showdown Server' window." }
Write-Host 'Server and client are up.'

Write-Step 'Opening browser window(s)'
Add-Type -AssemblyName System.Windows.Forms
$area = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
$i = 0
foreach ($p in $Profiles) {
	$dir = Join-Path $ProfileRoot $ProfileDirs[$p]
	New-Item -ItemType Directory -Force $dir | Out-Null

	# Close this profile's window from a previous launch so tabs don't pile up.
	Get-CimInstance Win32_Process -Filter "Name='brave.exe'" |
		Where-Object { $_.CommandLine -like "*--user-data-dir=$dir*" } |
		ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
	Start-Sleep -Milliseconds 800

	# Never restore the last session (it reopened old tabs on top of the new one): killing the window above looks
	# like a crash to Brave. Only the saved tabs are deleted; logins, teams and settings stay.
	Remove-Item -Recurse -Force (Join-Path $dir 'Default\Sessions') -ErrorAction SilentlyContinue

	$url = "http://localhost:$ClientPort/play.pokemonshowdown.com/autologin.html?~~localhost:$ServerPort#$p"
	$browserArgs = @("--user-data-dir=$dir", '--no-first-run', '--no-default-browser-check', '--new-window',
		'--hide-crash-restore-bubble')
	if ($Profiles.Count -gt 1) {
		# side by side: each window gets an equal slice of the screen width
		$w = [int]($area.Width / $Profiles.Count)
		$browserArgs += "--window-position=$($area.X + $w * $i),$($area.Y)"
		$browserArgs += "--window-size=$w,$($area.Height)"
	}
	$browserArgs += $url
	Start-Process $Browser -ArgumentList $browserArgs
	Write-Host "Opened $($ProfileDirs[$p]) window"
	$i++
}

Write-Host ''
Write-Host 'Done. Close the "Showdown Server" and "Showdown Client" windows to shut everything down.' -ForegroundColor Green
if ($notes) {
	Write-Host 'Reminder: there are local changes not on GitHub (see the warning above).' -ForegroundColor Yellow
	Read-Host 'Press Enter to close this window'
}
