$ProgressPreference = "SilentlyContinue"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root
New-Item -ItemType Directory -Force logs | Out-Null
$log = Join-Path $root "logs\build-check.txt"
"JAVA_HOME: $env:JAVA_HOME"
"local.properties: " + ((Get-Content local.properties -ErrorAction SilentlyContinue | Where-Object { $_ -match "^sdk.dir" }) -join " ")
$sdk = "$env:LOCALAPPDATA\Android\Sdk"
Get-ChildItem "$sdk\platforms" -ErrorAction SilentlyContinue | ForEach-Object { "platform {0}: android.jar present = {1}" -f $_.Name, (Test-Path (Join-Path $_.FullName "android.jar")) }
$out = (& .\gradlew.bat :app:compileDebugKotlin --console=plain 2>&1 | Out-String)
Set-Content -Path $log -Value $out
$errs = @($out -split "`n" | Where-Object { $_ -match "^e: " })
"Compile errors: " + $errs.Count
$errs | ForEach-Object { if ($_ -match "([^/\\]+\.kt):") { $Matches[1] } } | Group-Object | Sort-Object Count -Descending | Select-Object -First 15 | ForEach-Object { "{0,4}  {1}" -f $_.Count, $_.Name }
$msgs = @($out -split "`n" | Where-Object { $_ -match "What went wrong|Could not|SDK location|JDK|Execution failed" } | Select-Object -First 8)
if ($msgs.Count -gt 0) { "Build messages:"; $msgs }
if ($out -match "BUILD SUCCESSFUL") { "BUILD SUCCESSFUL" }
