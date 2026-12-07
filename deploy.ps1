<#
.SYNOPSIS
    Build + Deploy automático do Palavra que Encaixa
    - Gera APK assinado
    - Gera HTML offline
    - Calcula SHA-256
    - Publica no GitHub Pages (branch gh-pages)
    - Incrementa versão automaticamente

.PREREQUISITES
    - Repo criado no GitHub: pauloandre45/palavra-que-encaixa
    - Git configurado (git config user.name / user.email)
    - Token GitHub com permissão 'repo' (gh auth login ou GITHUB_TOKEN env)

.USAGE
    .\deploy.ps1           # Build + deploy completo
    .\deploy.ps1 -OnlyBuild # Só build local, não sobe pro GitHub
#>

param(
    [switch]$OnlyBuild,
    [string]$Repo = "pauloandre45/palavra-que-encaixa",
    [string]$Branch = "gh-pages"
)

$ErrorActionPreference = 'Stop'

# ─── Config ──────────────────────────────────────────────────────────────
$root = $PSScriptRoot
$entrega = Join-Path $root 'entrega'
$androidAssets = Join-Path $root 'android\assets'
$versionFile = Join-Path $androidAssets 'versao.txt'
$updateUrlFile = Join-Path $androidAssets 'update-url.txt'

# ─── Helpers ─────────────────────────────────────────────────────────────
function Log($msg) { Write-Host "[$(Get-Date -Format 'HH:mm:ss')] $msg" -ForegroundColor Cyan }
function Err($msg) { Write-Host "[$(Get-Date -Format 'HH:mm:ss')] ERRO: $msg" -ForegroundColor Red; exit 1 }

# ─── 1. Ler versão atual ────────────────────────────────────────────────
if (-not (Test-Path $versionFile)) { Err "versao.txt não encontrado em $androidAssets" }
$versaoAtual = [int](Get-Content $versionFile -Raw).Trim()
$novaVersao = $versaoAtual + 1
Log "Versão atual: $versaoAtual → Nova versão: $novaVersao"

# ─── 2. Build (gera HTML + APK) ─────────────────────────────────────────
Log "=== BUILD ==="
& "$root\build.ps1"
if ($LASTEXITCODE -ne 0) { Err "Build falhou" }

$htmlFile = Join-Path $entrega 'Palavra-que-Encaixa.html'
if (-not (Test-Path $htmlFile)) { Err "HTML não gerado em $htmlFile" }

# ─── 3. SHA-256 do HTML ─────────────────────────────────────────────────
$hash = (Get-FileHash -Algorithm SHA256 $htmlFile).Hash.ToLower()
Log "SHA-256: $hash"

# ─── 4. Atualizar versao.txt local ──────────────────────────────────────
Set-Content -Path $versionFile -Value "$novaVersao" -NoNewline -Encoding UTF8
Log "versao.txt atualizado para $novaVersao"

# ─── 5. Se só build, para aqui ──────────────────────────────────────────
if ($OnlyBuild) {
    Log "✅ Build local concluído (APK em $entrega\Palavra-que-Encaixa.apk)"
    exit 0
}

# ─── 6. Preparar arquivos para GitHub Pages ─────────────────────────────
$tmpDir = Join-Path $env:TEMP "pqe-deploy-$(Get-Random)"
New-Item -ItemType Directory -Force -Path $tmpDir | Out-Null

# versao.json
$versaoJson = @{
    versao = $novaVersao
    sha256 = $hash
} | ConvertTo-Json -Depth 3
Set-Content -Path (Join-Path $tmpDir 'versao.json') -Value $versaoJson -Encoding UTF8

# jogo.html (copia o HTML offline)
Copy-Item -LiteralPath $htmlFile -Destination (Join-Path $tmpDir 'jogo.html') -Force

Log "Arquivos de deploy preparados em $tmpDir"

# ─── 7. Push para gh-pages ──────────────────────────────────────────────
Log "=== DEPLOY GitHub Pages ==="

# Clona/atualiza branch gh-pages num worktree temporário
$worktree = Join-Path $env:TEMP "pqe-ghpages-$(Get-Random)"
git worktree add --force -B $Branch $worktree origin/$Branch 2>$null `
    || git worktree add --force -B $Branch $worktree 2>$null `
    || (git init $worktree; cd $worktree; git checkout --orphan $Branch; git commit --allow-empty -m "init"; git remote add origin "https://github.com/$Repo.git")

cd $worktree
# Limpa arquivos antigos (mantém .git)
Get-ChildItem -Force | Where-Object { $_.Name -ne '.git' } | Remove-Item -Recurse -Force

# Copia novos arquivos
Copy-Item -LiteralPath (Join-Path $tmpDir '*') -Destination $worktree -Force -Recurse

# Commit + push
git config user.name "deploy-bot" 2>$null
git config user.email "deploy@local" 2>$null
git add -A
git commit -m "🚀 Deploy v$novaVersao - $(Get-Date -Format 'yyyy-MM-dd HH:mm')" -q
git push origin $Branch -f -q

Log "✅ Deploy concluído: https://$($Repo.Split('/')[0]).github.io/$($Repo.Split('/')[1])/"

# ─── 8. Cleanup ─────────────────────────────────────────────────────────
git worktree remove $worktree -f 2>$null
Remove-Item -Recurse -Force $tmpDir -ErrorAction SilentlyContinue

Log "🎉 TUDO PRONTO! Versão $novaVersao publicada."
Log "   APK: $entrega\Palavra-que-Encaixa.apk"
Log "   Pages: https://$($Repo.Split('/')[0]).github.io/$($Repo.Split('/')[1])/"
Log "   Próximo APK buildado já virá com v$novaVersao embutida."