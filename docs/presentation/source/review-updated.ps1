param([string]$ProjectRoot=(Resolve-Path (Join-Path $PSScriptRoot '../../..')).Path,[int[]]$Slides=@(1,5,7,9,15,16,26,31))
$ErrorActionPreference='Stop'
$taskOutput=Join-Path $ProjectRoot 'docs/presentation'
$taskReview=Join-Path $ProjectRoot '.rebuild-check/presentation-update/native'
New-Item -ItemType Directory -Path $taskReview -Force | Out-Null
$taskAlreadyRunning=@(Get-Process POWERPNT -ErrorAction SilentlyContinue).Count -gt 0
$taskPpt=$null;$taskDeck=$null
try {
 $taskPpt=New-Object -ComObject PowerPoint.Application
 $taskDeck=$taskPpt.Presentations.Open((Join-Path $taskOutput 'DineFlow_Updated.pptx'),-1,0,0)
 if($taskDeck.Slides.Count -ne 45){throw 'Unexpected slide count'}
 foreach($taskIndex in $Slides){
  $taskDeck.Slides.Item($taskIndex).Export((Join-Path $taskReview ('slide-'+$taskIndex+'.png')),'PNG',1920,1080)
 }
 $taskDeck.SaveAs((Join-Path $taskOutput 'DineFlow_Updated.pdf'),32)
 Write-Output ('Exported 45-page PDF and '+$Slides.Count+' changed-slide previews')
} finally {if($taskDeck){$taskDeck.Close()};if($taskPpt -and -not $taskAlreadyRunning){$taskPpt.Quit()};if($taskPpt){[void][Runtime.InteropServices.Marshal]::ReleaseComObject($taskPpt)}}
