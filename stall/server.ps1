# Local server for the stall, for Windows. It only needs the PowerShell that comes with Windows.
# It serves the game on 127.0.0.1 and keeps the visitor list on the Desktop. Nothing goes online.
# The browser builds the Excel file, this only reads and writes it. server.pl does the same on Mac and Linux.
param([switch]$NoOpen)
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..')).TrimEnd('\')
$limit = 20MB
$types = @{ html='text/html; charset=utf-8'; css='text/css; charset=utf-8'; js='text/javascript; charset=utf-8'; png='image/png'; jpg='image/jpeg'; jpeg='image/jpeg'; gif='image/gif'; svg='image/svg+xml'; webp='image/webp'; ico='image/x-icon'; woff2='font/woff2'; mp3='audio/mpeg'; ogg='audio/ogg'; wav='audio/wav' }
$latin = [Text.Encoding]::GetEncoding(28591)
# this also finds a Desktop that OneDrive has moved. STALL_DESKTOP is for tests
$desktop = $env:STALL_DESKTOP
if (-not $desktop) { $desktop = [Environment]::GetFolderPath('Desktop') }
if (-not (Test-Path -LiteralPath $desktop)) { [void][IO.Directory]::CreateDirectory($desktop) }
$backups = Join-Path $desktop 'Space Runners backups'
$cloud = 0
if ($desktop -match 'OneDrive|Dropbox|Google ?Drive') { $cloud = 1 }

function Get-Hello($port) {
  try {
    $r = [Net.HttpWebRequest]::Create("http://127.0.0.1:$port/stall/hello")
    $r.Proxy = $null; $r.Timeout = 2000; $r.Headers.Add('X-Stall', '1')
    $a = $r.GetResponse(); $t = (New-Object IO.StreamReader($a.GetResponseStream())).ReadToEnd(); $a.Close(); return $t
  } catch { return '' }
}
# always the same port if possible: the browser keeps scores and waiting entries per address
$first = 8470; if ($env:STALL_PORT) { $first = [int]$env:STALL_PORT }
$server = $null; $port = 0
foreach ($p in $first..($first + 4)) {
  try {
    $s = New-Object Net.Sockets.TcpListener([Net.IPAddress]::Loopback, $p)
    $s.ExclusiveAddressUse = $true; $s.Start(); $server = $s; $port = $p; break
  } catch {
    if ((Get-Hello $p) -match '"stall":1') {
      Write-Host "Already running: http://127.0.0.1:$p/"
      if (-not $NoOpen) { Start-Process "http://127.0.0.1:$p/" }
      exit 0
    }
  }
}
if (-not $server) { Write-Host "Ports $first to $($first + 4) are all in use."; exit 1 }
$raw = New-Object byte[] 24
$rng = [Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($raw); $rng.Dispose()
$token = [BitConverter]::ToString($raw).Replace('-', '').ToLower()
$origin = "http://127.0.0.1:$port"

function Get-Hash([byte[]]$bytes) {
  $sha = [Security.Cryptography.SHA256]::Create()
  try { return [BitConverter]::ToString($sha.ComputeHash($bytes)).Replace('-', '').ToLower() } finally { $sha.Dispose() }
}
function Send-Answer($stream, [int]$code, [byte[]]$body, $headers = @{}, [switch]$HeadOnly) {
  $words = @{ 200='OK'; 400='Bad Request'; 403='Forbidden'; 404='Not Found'; 405='Method Not Allowed'; 409='Conflict'; 413='Too Large'; 423='Locked'; 500='Error' }
  $h = @{ 'Content-Type'='text/plain; charset=utf-8'; 'Content-Length'=$body.Length; 'Cache-Control'='no-store'; 'Connection'='close'; 'X-Content-Type-Options'='nosniff'; 'X-Frame-Options'='DENY'; 'Cross-Origin-Resource-Policy'='same-origin'; 'Referrer-Policy'='no-referrer' }
  foreach ($k in $headers.Keys) { $h[$k] = $headers[$k] }
  $top = "HTTP/1.1 $code $($words[$code])`r`n"
  foreach ($k in $h.Keys) { $top += "${k}: $($h[$k])`r`n" }
  $b = $latin.GetBytes($top + "`r`n")
  $stream.Write($b, 0, $b.Length)
  if (-not $HeadOnly -and $body.Length) { $stream.Write($body, 0, $body.Length) }
  $stream.Flush()
}
function Send-Text($stream, [int]$code, [string]$text) { Send-Answer $stream $code ($latin.GetBytes($text)) }

function Send-List($stream, $name) {
  $p = Join-Path $desktop $name
  if (-not [IO.File]::Exists($p)) { Send-Text $stream 404 'no file yet'; return }
  # Excel lets others read while it has the file open
  $f = New-Object IO.FileStream($p, [IO.FileMode]::Open, [IO.FileAccess]::Read, ([IO.FileShare]::ReadWrite -bor [IO.FileShare]::Delete))
  try { $m = New-Object IO.MemoryStream; $f.CopyTo($m); $data = $m.ToArray() } finally { $f.Dispose() }
  $locked = 0
  try { $t = [IO.File]::Open($p, 'Open', 'ReadWrite', 'None'); $t.Dispose() } catch { $locked = 1 }
  Send-Answer $stream 200 $data @{ 'Content-Type'='application/octet-stream'; 'X-Version'=(Get-Hash $data); 'X-Locked'=$locked }
}
function Save-List($stream, $name, $h, [byte[]]$body) {
  $p = Join-Path $desktop $name
  $text = $latin.GetString($body)
  $good = $text.StartsWith("PK$([char]3)$([char]4)", [StringComparison]::Ordinal) -and $text.LastIndexOf("PK$([char]5)$([char]6)", [StringComparison]::Ordinal) -ge ($body.Length - 66000) -and $text.LastIndexOf("PK$([char]5)$([char]6)", [StringComparison]::Ordinal) -ge 0
  if (-not $good -or $text.IndexOf('[Content_Types].xml', [StringComparison]::Ordinal) -lt 0 -or $text.IndexOf('xl/workbook.xml', [StringComparison]::Ordinal) -lt 0) { Send-Text $stream 400 'not an xlsx'; return }
  $there = [IO.File]::Exists($p); $version = 'none'
  if ($there) {
    # open for us alone. this fails while Excel has it open
    try { $f = [IO.File]::Open($p, 'Open', 'ReadWrite', 'None') } catch { Send-Text $stream 423 'open in another program'; return }
    try { $m = New-Object IO.MemoryStream; $f.CopyTo($m); $old = $m.ToArray() } finally { $f.Dispose() }
    $version = Get-Hash $old
  }
  if ($version -ne $h['x-version']) { Send-Text $stream 409 'changed'; return }
  if ($there) {
    # the file as it was before the first change of the day
    [void][IO.Directory]::CreateDirectory($backups)
    $b = Join-Path $backups ($name.Replace('.xlsx', (Get-Date).ToString(' yyyy-MM-dd', [Globalization.CultureInfo]::InvariantCulture) + '.xlsx'))
    if (-not [IO.File]::Exists($b)) { [IO.File]::WriteAllBytes("$b.part", $old); [IO.File]::Move("$b.part", $b) }
  }
  $tmp = Join-Path $desktop ".space-runners-$PID.tmp"
  try {
    $f = New-Object IO.FileStream($tmp, [IO.FileMode]::Create, [IO.FileAccess]::Write)
    try { $f.Write($body, 0, $body.Length); $f.Flush($true) } finally { $f.Dispose() }
    if ($there) { [IO.File]::Replace($tmp, $p, [NullString]::Value) } else { [IO.File]::Move($tmp, $p) }
  } catch {
    if ([IO.File]::Exists($tmp)) { [IO.File]::Delete($tmp) }
    Send-Text $stream 423 'cannot write'; return
  }
  Send-Answer $stream 200 ($latin.GetBytes('saved')) @{ 'X-Version'=(Get-Hash $body) }
}
function Invoke-Request($client) {
  $client.ReceiveTimeout = 5000; $client.SendTimeout = 15000
  $stream = $client.GetStream(); $buffer = New-Object byte[] 65536; $m = New-Object IO.MemoryStream; $end = -1
  while ($end -lt 0) {
    $n = $stream.Read($buffer, 0, $buffer.Length); if ($n -le 0) { return }
    $m.Write($buffer, 0, $n); $in = $latin.GetString($m.ToArray()); $end = $in.IndexOf("`r`n`r`n", [StringComparison]::Ordinal)
    if ($end -lt 0 -and $m.Length -gt 32768) { return }
  }
  $lines = $in.Substring(0, $end) -split "`r`n"; $h = @{}
  foreach ($l in ($lines | Select-Object -Skip 1)) { $i = $l.IndexOf(':'); if ($i -gt 0) { $h[$l.Substring(0, $i).Trim().ToLower()] = $l.Substring($i + 1).Trim() } }
  if ($lines[0] -cnotmatch '^([A-Z]+) (/\S*) HTTP/1\.[01]$') { Send-Text $stream 400 'bad request'; return }
  $method = $Matches[1]; $path, $query = $Matches[2] -split '\?', 2
  # the right name, or another website could point its own name at this computer
  if ($h['host'] -ne "127.0.0.1:$port") { Send-Text $stream 403 'wrong host'; return }
  if ($path -cmatch '^/stall/(hello|file)$') {
    $what = $Matches[1]
    # only our own pages: no other origin, and a header that other websites cannot send
    if (($h.ContainsKey('origin') -and $h['origin'] -ne $origin) -or ($h.ContainsKey('sec-fetch-site') -and $h['sec-fetch-site'] -ne 'same-origin')) { Send-Text $stream 403 'wrong origin'; return }
    if ($what -eq 'hello') {
      if ($method -ne 'GET' -or $h['x-stall'] -ne '1') { Send-Text $stream 403 'no'; return }
      Send-Answer $stream 200 ($latin.GetBytes("{`"stall`":1,`"token`":`"$token`",`"cloud`":$cloud}")) @{ 'Content-Type'='application/json' }; return
    }
    if ($h['x-stall'] -cne $token) { Send-Text $stream 403 'wrong token'; return }
    # number 2 to 9 is only for when an earlier file cannot be read
    if ("$query" -notmatch '^n=([1-9])$') { Send-Text $stream 400 'which file'; return }
    $name = 'Space Runners visitors.xlsx'; if ($Matches[1] -ne '1') { $name = "Space Runners visitors $($Matches[1]).xlsx" }
    if ($method -eq 'GET') { Send-List $stream $name; return }
    if ($method -ne 'PUT') { Send-Text $stream 405 'no'; return }
    if ("$($h['content-length'])" -notmatch '^\d{1,9}$') { Send-Text $stream 400 'no length'; return }
    $size = [int]$h['content-length']
    if ($size -gt $limit) { Send-Text $stream 413 'too large'; return }
    $all = New-Object IO.MemoryStream; $have = $m.ToArray(); $all.Write($have, $end + 4, $have.Length - $end - 4)
    while ($all.Length -lt $size) { $n = $stream.Read($buffer, 0, $buffer.Length); if ($n -le 0) { return }; $all.Write($buffer, 0, $n) }
    if ($all.Length -ne $size) { Send-Text $stream 400 'wrong length'; return }
    Save-List $stream $name $h $all.ToArray(); return
  }
  if ($method -ne 'GET' -and $method -ne 'HEAD') { Send-Text $stream 405 'no'; return }
  if ($path -eq '/') { $path = '/index.html' }
  $path = $path.Replace('%20', ' ')
  $ext = [IO.Path]::GetExtension(($path -replace '[^A-Za-z0-9_\-. /]', '')).TrimStart('.').ToLower()
  if ($path -notmatch '^(/[A-Za-z0-9_\- ][A-Za-z0-9_\- .]*)+$' -or $path -match '\.\.|^/(stall|tests|node_modules)/' -or -not $ext -or -not $types.ContainsKey($ext)) { Send-Text $stream 404 'not found'; return }
  $file = [IO.Path]::GetFullPath($root + $path.Replace('/', '\'))
  if (-not $file.StartsWith($root + '\', [StringComparison]::OrdinalIgnoreCase) -or -not [IO.File]::Exists($file)) { Send-Text $stream 404 'not found'; return }
  Send-Answer $stream 200 ([IO.File]::ReadAllBytes($file)) @{ 'Content-Type'=$types[$ext]; 'Cache-Control'='no-cache' } -HeadOnly:($method -eq 'HEAD')
}

Write-Host ''
Write-Host "Space Runners is running: $origin/"
Write-Host "Visitor list page:        $origin/organiser.html"
Write-Host "Excel file:               $(Join-Path $desktop 'Space Runners visitors.xlsx')"
if ($cloud) { Write-Host 'NOTE: this Desktop is copied to a cloud, so the list is not only on this laptop.' }
Write-Host ''
Write-Host 'Keep this window open. Close it to stop the game.'
if (-not $NoOpen) { Start-Process "$origin/" }

# one request at a time. browsers open spare connections, those wait here without blocking the others
$waiting = New-Object Collections.ArrayList
while ($true) {
  while ($server.Pending()) { [void]$waiting.Add(@{ client=$server.AcceptTcpClient(); since=[DateTime]::UtcNow }) }
  $busy = $false
  foreach ($w in @($waiting)) {
    $gone = $false
    try { $ready = $w.client.Client.Poll(0, [Net.Sockets.SelectMode]::SelectRead) } catch { $ready = $true }
    if ($ready) {
      $busy = $true; $gone = $true
      try { if ($w.client.Available -gt 0) { Invoke-Request $w.client } } catch { try { Send-Text $w.client.GetStream() 500 'error' } catch {} }
    } elseif (([DateTime]::UtcNow - $w.since).TotalSeconds -gt 30) { $gone = $true }
    if ($gone) { $w.client.Close(); $waiting.Remove($w) }
  }
  if (-not $busy) { Start-Sleep -Milliseconds 10 }
}
