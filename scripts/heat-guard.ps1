# heat-guard.ps1: keeps the dev laptop cool while agents work (user rule: never above 90 °C).
# Every few seconds it reads the ACPI thermal zone and the CPU load. When it gets warm it slows down, and then
# stops, ONLY developer tools started by agents: test browsers (headless_shell, chrome-headless-shell), and the
# node processes that run vite, vitest, playwright, wrangler, esbuild or pnpm, plus workerd. It never touches the
# Claude app, your browser, Telegram or anything else.
#
#   powershell -ExecutionPolicy Bypass -File scripts/heat-guard.ps1            # run (Ctrl+C to stop)
#   powershell -ExecutionPolicy Bypass -File scripts/heat-guard.ps1 -DryRun    # only log what it would do
#
# Status for humans and agents: %TEMP%\heat-guard.json (latest reading + last action), %TEMP%\heat-guard.log (history).
# Agents check the json before any heavy step and wait while "level" is "hot" or "stop".
param(
  [int]$IntervalSec = 5,
  [double]$ThrottleC = 80,   # slow dev tools down from here (Idle priority, 2 CPU cores)
  [double]$StopC = 85,       # stop test browsers + dev node processes from here (margin under the user's 90 °C)
  [int]$ThrottleLoad = 60,   # % total CPU: also throttle when the load stays this high
  [int]$StopLoad = 85,       # % total CPU, sustained for $SustainSec: also stop
  [int]$SustainSec = 20,
  [switch]$DryRun
)

$status = Join-Path $env:TEMP 'heat-guard.json'
$logf = Join-Path $env:TEMP 'heat-guard.log'
$devNode = 'vite|vitest|playwright|wrangler|esbuild|pnpm|next|tsx|ts-node|miniflare'
$browsers = @('headless_shell', 'chrome-headless-shell')
$cores = [Environment]::ProcessorCount
$twoCores = [IntPtr]([Math]::Min(3, [Math]::Pow(2, $cores) - 1))   # affinity mask: first 2 cores
$highSince = $null

function Write-Log([string]$msg) {
  $line = '{0}  {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $msg
  Add-Content -Path $logf -Value $line -Encoding utf8
  Write-Host $line
}

function Get-TempC {
  try {
    $t = Get-CimInstance Win32_PerfFormattedData_Counters_ThermalZoneInformation -ErrorAction Stop |
      ForEach-Object { $_.HighPrecisionTemperature / 10 - 273.15 } | Measure-Object -Maximum
    if ($t.Count -gt 0) { return [Math]::Round($t.Maximum, 1) }
  } catch {}
  try {
    $t = Get-CimInstance -Namespace root/wmi MSAcpi_ThermalZoneTemperature -ErrorAction Stop |
      ForEach-Object { $_.CurrentTemperature / 10 - 273.15 } | Measure-Object -Maximum
    if ($t.Count -gt 0) { return [Math]::Round($t.Maximum, 1) }
  } catch {}
  return $null
}

function Get-DevProcesses {
  $list = @()
  foreach ($b in $browsers) { $list += Get-Process -Name $b -ErrorAction SilentlyContinue }
  $list += Get-Process -Name 'workerd' -ErrorAction SilentlyContinue
  $nodes = Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -match $devNode }
  foreach ($n in $nodes) { $p = Get-Process -Id $n.ProcessId -ErrorAction SilentlyContinue; if ($p) { $list += $p } }
  return $list
}

function Invoke-Throttle($procs) {
  $n = 0
  foreach ($p in $procs) {
    try {
      if (-not $DryRun) {
        if ($p.PriorityClass -ne 'Idle') { $p.PriorityClass = 'Idle' }
        if ($p.ProcessorAffinity -ne $twoCores) { $p.ProcessorAffinity = $twoCores }
      }
      $n++
    } catch {}
  }
  return $n
}

function Invoke-Stop($procs) {
  $names = @()
  foreach ($p in $procs) {
    try { if (-not $DryRun) { Stop-Process -Id $p.Id -Force -ErrorAction Stop }; $names += "$($p.ProcessName)#$($p.Id)" } catch {}
  }
  return $names
}

Write-Log ("heat-guard started (throttle {0} C / {1}% load, stop {2} C / {3}% for {4}s){5}" -f $ThrottleC, $ThrottleLoad, $StopC, $StopLoad, $SustainSec, $(if ($DryRun) { ' DRY RUN' } else { '' }))
while ($true) {
  $temp = Get-TempC
  $load = [int](Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average
  $now = Get-Date
  if ($load -ge $StopLoad) { if (-not $highSince) { $highSince = $now } } else { $highSince = $null }
  $sustained = $highSince -and (($now - $highSince).TotalSeconds -ge $SustainSec)

  $level = 'ok'; $action = ''
  if (($temp -ne $null -and $temp -ge $StopC) -or $sustained) {
    $level = 'stop'
    $stopped = Invoke-Stop (Get-DevProcesses)
    if ($stopped.Count) { $action = 'stopped ' + ($stopped -join ', '); Write-Log ("STOP at {0} C / {1}%: {2}" -f $temp, $load, $action) }
  } elseif (($temp -ne $null -and $temp -ge $ThrottleC) -or $load -ge $ThrottleLoad) {
    $level = 'hot'
    $n = Invoke-Throttle (Get-DevProcesses)
    if ($n) { $action = "throttled $n dev processes"; Write-Log ("HOT at {0} C / {1}%: {2}" -f $temp, $load, $action) }
  }
  $obj = [ordered]@{ time = $now.ToString('s'); tempC = $temp; load = $load; level = $level; lastAction = $action; stopAtC = $StopC; throttleAtC = $ThrottleC }
  ($obj | ConvertTo-Json -Compress) | Set-Content -Path $status -Encoding utf8
  Start-Sleep -Seconds $IntervalSec
}
