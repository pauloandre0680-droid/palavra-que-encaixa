$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression,System.IO.Compression.FileSystem
$root=$PSScriptRoot
$cache='E:\AI\caches\builds\palavra-android'
$work=Join-Path $cache 'build-v1'
$private=Join-Path $cache 'assinatura-local'
$env:JAVA_HOME=(Get-ChildItem -LiteralPath "$cache\jdk" -Directory | Select-Object -First 1).FullName
$jdk=Join-Path $env:JAVA_HOME 'bin'
$tools=(Get-ChildItem -LiteralPath "$cache\tools" -Directory | Select-Object -First 1).FullName
$android=Join-Path (Get-ChildItem -LiteralPath "$cache\platform" -Directory | Select-Object -First 1).FullName 'android.jar'
$env:TEMP=Join-Path $cache 'tmp'; $env:TMP=$env:TEMP
foreach($d in @($work,$private,"$work\assets","$work\classes","$work\dex",$env:TEMP,"$root\entrega")){[IO.Directory]::CreateDirectory($d) | Out-Null}
function Run([string]$exe,[string[]]$argv){& $exe @argv;if($LASTEXITCODE -ne 0){throw "$exe falhou: $LASTEXITCODE"}}
Run node @("$root\src\generate.cjs"); Run node @("$root\src\assemble.cjs")
Copy-Item -LiteralPath "$root\entrega\Palavra-que-Encaixa.html" -Destination "$work\assets\jogo.html" -Force
Get-ChildItem -LiteralPath "$root\android\assets" -File | Copy-Item -Destination "$work\assets" -Force
Run "$tools\aapt2.exe" @('compile','--dir',"$root\android\res",'-o',"$work\resources.zip")
Run "$tools\aapt2.exe" @('link','--manifest',"$root\android\AndroidManifest.xml",'-I',$android,'-A',"$work\assets",'-o',"$work\base.apk","$work\resources.zip")
Remove-Item -LiteralPath "$work\classes" -Recurse -Force -ErrorAction SilentlyContinue
[IO.Directory]::CreateDirectory("$work\classes") | Out-Null
Run "$jdk\javac.exe" @('--release','8','-encoding','UTF-8','-classpath',$android,'-d',"$work\classes","$root\android\Jogo.java")
$classFiles=@(Get-ChildItem -LiteralPath "$work\classes" -Recurse -Filter '*.class' | ForEach-Object {$_.FullName})
Run "$jdk\java.exe" (@('-cp',"$tools\lib\d8.jar",'com.android.tools.r8.D8','--min-api','26','--lib',$android,'--output',"$work\dex") + $classFiles)
$zip=[IO.Compression.ZipFile]::Open("$work\base.apk",[IO.Compression.ZipArchiveMode]::Update)
try{$old=$zip.GetEntry('classes.dex');if($old){$old.Delete()};[IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,"$work\dex\classes.dex",'classes.dex')|Out-Null}finally{$zip.Dispose()}
Run "$tools\zipalign.exe" @('-f','4',"$work\base.apk","$work\aligned.apk")
$key=Join-Path $private 'encaixe.p12';$cred=Join-Path $private 'credencial.dpapi'
if(!(Test-Path $key)){
  $env:ENCAIXE_KEY=[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
  ConvertTo-SecureString $env:ENCAIXE_KEY -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -LiteralPath $cred
  Run "$jdk\keytool.exe" @('-genkeypair','-keystore',$key,'-storetype','PKCS12','-storepass:env','ENCAIXE_KEY','-alias','encaixe','-keyalg','RSA','-keysize','3072','-validity','10000','-dname','CN=Palavra que Encaixa')
}else{
  $secret=Get-Content -LiteralPath $cred -Raw | ForEach-Object {ConvertTo-SecureString $_.Trim()}
  $env:ENCAIXE_KEY=([Net.NetworkCredential]::new('',$secret)).Password
}
$apk="$root\entrega\Palavra-que-Encaixa.apk"
try{Run "$jdk\java.exe" @('-jar',"$tools\lib\apksigner.jar",'sign','--ks',$key,'--ks-key-alias','encaixe','--ks-pass','env:ENCAIXE_KEY','--v4-signing-enabled','false','--out',$apk,"$work\aligned.apk")}finally{Remove-Item Env:\ENCAIXE_KEY -ErrorAction SilentlyContinue}
Run "$tools\zipalign.exe" @('-c','4',$apk)
Run "$jdk\java.exe" @('-jar',"$tools\lib\apksigner.jar",'verify','--verbose',$apk)
Run "$tools\aapt2.exe" @('dump','badging',$apk)
