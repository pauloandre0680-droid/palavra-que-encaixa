param(
    [string]$Repo = 'pauloandre0680-droid/palavra-que-encaixa'
)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$versionFile = Join-Path $root 'android\assets\versao.txt'
$manifestFile = Join-Path $root 'android\AndroidManifest.xml'
$htmlFile = Join-Path $root 'entrega\Palavra-que-Encaixa.html'
$apkFile = Join-Path $root 'entrega\Palavra-que-Encaixa.apk'
$utf8NoBom = New-Object System.Text.UTF8Encoding -ArgumentList $false

function Invoke-Git {
    param([string]$WorkingDirectory, [string[]]$Arguments)
    & git -C $WorkingDirectory @Arguments
    if ($LASTEXITCODE -ne 0) { throw "git $($Arguments -join ' ') falhou." }
}

$ghCommand = Get-Command gh -ErrorAction SilentlyContinue
$ghExe = if ($ghCommand) { $ghCommand.Source } else { Join-Path $env:ProgramFiles 'GitHub CLI\gh.exe' }
if (-not (Test-Path -LiteralPath $ghExe)) { throw 'GitHub CLI (gh) não está instalado.' }
$ghDirectory = Split-Path -Parent $ghExe
if (($env:PATH -split ';') -notcontains $ghDirectory) { $env:PATH = "$ghDirectory;$env:PATH" }
& $ghExe auth status
if ($LASTEXITCODE -ne 0) { throw 'Autentique o GitHub primeiro com: gh auth login' }
$owner = $Repo.Split('/')[0]
$login = (& $ghExe api user -q .login).Trim()
if ($LASTEXITCODE -ne 0) { throw 'Não foi possível confirmar a conta autenticada no GitHub.' }
if ($login -ne $owner) { throw "A conta autenticada é '$login', mas o repositório configurado está em '$owner'." }
& $ghExe auth setup-git
if ($LASTEXITCODE -ne 0) { throw 'Não foi possível configurar o Git para usar a autenticação do GitHub CLI.' }

$previousErrorActionPreference = $ErrorActionPreference
try {
    $ErrorActionPreference = 'Continue'
    & $ghExe repo view $Repo --json nameWithOwner *> $null
    $repoExists = $LASTEXITCODE -eq 0
} finally {
    $ErrorActionPreference = $previousErrorActionPreference
}
if (-not $repoExists) {
    & $ghExe repo create $Repo --public --description 'Palavra que Encaixa - jogo de palavras em família'
    if ($LASTEXITCODE -ne 0) { throw "Não foi possível criar o repositório público $Repo." }
}
$repoRoot = (Resolve-Path $root).Path
$expectedRemote = "https://github.com/$Repo.git"
$remote = (& git -C $repoRoot remote get-url origin 2>$null)
if ($LASTEXITCODE -ne 0) {
    & git -C $repoRoot remote add origin $expectedRemote
    if ($LASTEXITCODE -ne 0) { throw 'Não foi possível configurar o remote origin.' }
} elseif ($remote -ne $expectedRemote) {
    & git -C $repoRoot remote set-url origin $expectedRemote
    if ($LASTEXITCODE -ne 0) { throw 'Não foi possível atualizar o remote origin.' }
}

$currentVersion = [int](Get-Content -LiteralPath $versionFile -Raw).Trim()
$nextVersion = $currentVersion + 1
$oldManifest = [IO.File]::ReadAllText($manifestFile)
$newManifest = [regex]::Replace($oldManifest, 'android:versionCode="\d+"', "android:versionCode=`"$nextVersion`"", 1)
if ($newManifest -eq $oldManifest) { throw 'Não foi possível atualizar android:versionCode no manifesto.' }

[IO.File]::WriteAllText($versionFile, [string]$nextVersion, $utf8NoBom)
[IO.File]::WriteAllText($manifestFile, $newManifest, $utf8NoBom)
try {
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'build.ps1')
    if ($LASTEXITCODE -ne 0) { throw 'Build do APK/HTML falhou.' }
} catch {
    [IO.File]::WriteAllText($versionFile, [string]$currentVersion, $utf8NoBom)
    [IO.File]::WriteAllText($manifestFile, $oldManifest, $utf8NoBom)
    throw
}

if (-not (Test-Path -LiteralPath $htmlFile)) { throw "HTML não encontrado: $htmlFile" }
if (-not (Test-Path -LiteralPath $apkFile)) { throw "APK não encontrado: $apkFile" }
$hash = (Get-FileHash -LiteralPath $htmlFile -Algorithm SHA256).Hash.ToLowerInvariant()
$json = @{ versao = $nextVersion; sha256 = $hash } | ConvertTo-Json

& git -C $repoRoot add -- LEIA-ME.txt src/app.js src/game.html qa/mobile.cjs android/assets/versao.txt android/assets/update-url.txt android/AndroidManifest.xml build.ps1 deploy.ps1 entrega/Palavra-que-Encaixa.html entrega/Palavra-que-Encaixa.apk
if ($LASTEXITCODE -ne 0) { throw 'Não foi possível preparar as alterações locais.' }
& git -C $repoRoot diff --cached --quiet
if ($LASTEXITCODE -eq 1) {
    $message = "Publish jogo v$nextVersion`n`nCo-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
    & git -C $repoRoot commit -m $message
    if ($LASTEXITCODE -ne 0) { throw 'Não foi possível criar o commit local.' }
}
Invoke-Git $repoRoot @('push', 'origin', 'main')

$tempRoot = Join-Path $env:TEMP ("pqe-publish-" + [guid]::NewGuid().ToString('N'))
$pagesRoot = Join-Path $tempRoot 'pages'
New-Item -ItemType Directory -Path $tempRoot | Out-Null
try {
    & git clone --quiet "https://github.com/$Repo.git" $pagesRoot
    if ($LASTEXITCODE -ne 0) { throw 'Não foi possível clonar o repositório para publicar o GitHub Pages.' }
    & git -C $pagesRoot config user.name 'GitHub Pages deploy'
    & git -C $pagesRoot config user.email 'deploy@users.noreply.github.com'
    $previousErrorActionPreference = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        & git -C $pagesRoot ls-remote --exit-code --heads origin gh-pages *> $null
        $hasPagesBranch = $LASTEXITCODE -eq 0
    } finally {
        $ErrorActionPreference = $previousErrorActionPreference
    }
    if ($hasPagesBranch) {
        Invoke-Git $pagesRoot @('checkout', 'gh-pages')
    } else {
        Invoke-Git $pagesRoot @('checkout', '--orphan', 'gh-pages')
        Get-ChildItem -LiteralPath $pagesRoot -Force |
            Where-Object { $_.Name -ne '.git' } |
            Remove-Item -Recurse -Force
    }

    Get-ChildItem -LiteralPath $pagesRoot -Force |
        Where-Object { $_.Name -ne '.git' } |
        Remove-Item -Recurse -Force
    Copy-Item -LiteralPath $htmlFile -Destination (Join-Path $pagesRoot 'jogo.html')
    [IO.File]::WriteAllText((Join-Path $pagesRoot 'versao.json'), $json, $utf8NoBom)
    Invoke-Git $pagesRoot @('add', '--all')
    & git -C $pagesRoot diff --cached --quiet
    if ($LASTEXITCODE -eq 1) {
        $message = "Publish GitHub Pages v$nextVersion`n`nCo-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
        & git -C $pagesRoot commit -m $message
        if ($LASTEXITCODE -ne 0) { throw 'Não foi possível criar o commit de GitHub Pages.' }
    }
    Invoke-Git $pagesRoot @('push', '--set-upstream', 'origin', 'gh-pages')

    $previousErrorActionPreference = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        & $ghExe api "repos/$Repo/pages" -X POST -F 'build_type=legacy' -F 'source[branch]=gh-pages' -F 'source[path]=/'
        $pagesCreated = $LASTEXITCODE -eq 0
    } finally {
        $ErrorActionPreference = $previousErrorActionPreference
    }
    if (-not $pagesCreated) {
        & $ghExe api "repos/$Repo/pages" -X PUT -F 'build_type=legacy' -F 'source[branch]=gh-pages' -F 'source[path]=/'
    }
    if ($LASTEXITCODE -ne 0) {
        throw 'Publicação feita, mas não foi possível configurar GitHub Pages automaticamente. Verifique Settings > Pages.'
    }
} finally {
    Remove-Item -LiteralPath $tempRoot -Recurse -Force -ErrorAction SilentlyContinue
}

Write-Host "Versão $nextVersion publicada."
Write-Host "APK: $apkFile"
Write-Host "GitHub Pages: https://$($Repo.Split('/')[0]).github.io/$($Repo.Split('/')[1])/"
