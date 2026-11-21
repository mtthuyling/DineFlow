param([string]$ConfigFile = 'web-config.local.json')
$ErrorActionPreference = 'Stop'
$mobileRoot = Split-Path $PSScriptRoot -Parent
$configPath = Join-Path $mobileRoot $ConfigFile
$config = Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
$publicConfig = @{
    apiKey = $config.DINEFLOW_FIREBASE_API_KEY
    appId = $config.DINEFLOW_FIREBASE_APP_ID
    projectId = $config.DINEFLOW_FIREBASE_PROJECT_ID
    messagingSenderId = $config.DINEFLOW_FIREBASE_MESSAGING_SENDER_ID
    authDomain = $config.DINEFLOW_FIREBASE_AUTH_DOMAIN
}
if ($publicConfig.projectId -ne 'dineflow-676d8' -or @($publicConfig.Values | Where-Object { !$_ }).Count -gt 0) {
    throw 'Expected the existing DineFlow Firebase Web configuration.'
}
$publicJson = $publicConfig | ConvertTo-Json -Compress
$worker = @"
// Generated from public Firebase Web configuration.
importScripts('https://www.gstatic.com/firebasejs/12.4.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/12.4.0/firebase-messaging-compat.js');
firebase.initializeApp($publicJson);
firebase.messaging();
"@
Set-Content -LiteralPath (Join-Path $mobileRoot 'web/firebase-messaging-sw.js') -Value $worker -Encoding utf8
Write-Output 'Configured the Firebase Web messaging service worker.'
