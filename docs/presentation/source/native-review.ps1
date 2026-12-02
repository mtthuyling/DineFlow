param([string]$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot '../../..')).Path,[switch]$WordOnly,[switch]$PowerPointOnly)
$ErrorActionPreference='Stop'
$taskOut=[System.IO.Path]::GetFullPath((Join-Path $ProjectRoot 'docs/presentation'))
$reviewRoot=Join-Path $ProjectRoot '.rebuild-check/presentation-build/native-review'
New-Item -ItemType Directory -Force -Path $reviewRoot | Out-Null
$word=$null;$wordDoc=$null
if(-not $PowerPointOnly){
try {
 $word=New-Object -ComObject Word.Application
 $word.Visible=$false;$word.DisplayAlerts=0
 $inputDoc=Join-Path $taskOut 'DineFlow_Speaker_Notes.docx'
 $wordDoc=$word.Documents.Open($inputDoc,$false,$true,$false)
 $wordDoc.ExportAsFixedFormat((Join-Path $reviewRoot 'DineFlow_Speaker_Notes.pdf'),17)
 Write-Output ('Word pages: '+$wordDoc.ComputeStatistics(2))
} finally {if($wordDoc){$wordDoc.Close(0)};if($word){$word.Quit();[void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($word)}}
}
if($WordOnly){return}
$ppt=$null;$presentation=$null
$alreadyRunning=@(Get-Process POWERPNT -ErrorAction SilentlyContinue).Count -gt 0
try {
 $ppt=New-Object -ComObject PowerPoint.Application
 foreach($name in @('DineFlow_Product_Showcase','DineFlow_Technical_Portfolio_EN')){
  $file=[System.IO.Path]::GetFullPath((Join-Path $taskOut ($name+'.pptx')))
  if(-not $file.StartsWith($taskOut,[System.StringComparison]::OrdinalIgnoreCase)){throw 'Unexpected document path'}
  $presentation=$ppt.Presentations.Open($file,-1,0,0)
  $imageOut=Join-Path $reviewRoot $name
  New-Item -ItemType Directory -Force -Path $imageOut | Out-Null
  $presentation.Export($imageOut,'PNG',1920,1080)
  $presentation.SaveAs((Join-Path $taskOut ($name+'.pdf')),32)
  Write-Output ($name+' native slides: '+$presentation.Slides.Count)
  $presentation.Close();$presentation=$null
 }
}finally{if($presentation){$presentation.Close()};if($ppt -and -not $alreadyRunning){$ppt.Quit()};if($ppt){[void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($ppt)}}
