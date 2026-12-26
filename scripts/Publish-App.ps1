param(
    [Parameter(Mandatory=$true)][string]$Project,
    [Parameter(Mandatory=$true)][string]$Apk,
    [switch]$PrepareOnly,
    # Release batches may stage validated APK metadata; the final call must
    # omit StageOnly to build and verify the complete signed catalog.
    [switch]$StageOnly
)
$ErrorActionPreference='Stop'
if($StageOnly -and -not $PrepareOnly){throw 'StageOnly requires PrepareOnly. Finish the release batch with a full catalog build/verification before publication.'}
$root=Split-Path $PSScriptRoot -Parent
& git -C $root config --local user.name 'Silver Shadow'
if($LASTEXITCODE -ne 0){throw 'Unable to configure public author alias.'}
& git -C $root config --local user.email '287698938+SilverShadow321@users.noreply.github.com'
if($LASTEXITCODE -ne 0){throw 'Unable to configure public no-reply identity.'}
$mutex=[Threading.Mutex]::new($false,'Local\EZAppsCatalogPublish')
$locked=$false
try {
    $locked=$mutex.WaitOne([TimeSpan]::FromMinutes(10))
    if(-not $locked){throw 'Another catalog publication is still running; retry this publication later.'}
    if(-not $PrepareOnly){
        $pending=@(& git -C $root status --porcelain)
        if($LASTEXITCODE -ne 0 -or $pending.Count -gt 0){throw 'The catalog has uncommitted work. Review and commit it before automated publication.'}
    }
    $catalogPath=Join-Path $root 'catalog.json'
    $catalog=Get-Content -Raw -LiteralPath $catalogPath | ConvertFrom-Json
    $app=@($catalog.apps | Where-Object project -eq $Project)
    if($app.Count -ne 1 -or $app[0].enabled -eq $false){throw 'Project is not enabled in the public catalog.'}
    $app=$app[0]
    $expectedRoot=[IO.Path]::GetFullPath((Join-Path (Split-Path $root -Parent) "$Project\artifacts"))
    $resolved=(Resolve-Path -LiteralPath $Apk).Path
    if([IO.Path]::GetDirectoryName($resolved) -ne $expectedRoot -or [IO.Path]::GetExtension($resolved) -ne '.apk'){throw 'Use the verified delivery APK in this project artifacts directory.'}
    $sdk=Join-Path ${env:ProgramFiles(x86)} 'Android\android-sdk\build-tools\36.0.0'
    $env:JAVA_HOME=Join-Path ${env:ProgramFiles(x86)} 'Android\openjdk\jdk-21.0.8'
    $cert=@(& (Join-Path $sdk 'apksigner.bat') verify --print-certs $resolved 2>&1) -join "`n"
    if($LASTEXITCODE -ne 0){throw 'APK signature verification failed.'}
    $signer=[regex]::Match($cert,'Signer #1 certificate SHA-256 digest: ([a-f0-9]+)').Groups[1].Value
    if($signer -ne $app.signer){throw 'Signing identity differs from the enrolled app.'}
    $badging=@(& (Join-Path $sdk 'aapt.exe') dump badging $resolved 2>&1) -join "`n"
    if($LASTEXITCODE -ne 0 -or $badging.Contains('application-debuggable')){throw 'Invalid or debuggable delivery APK.'}
    $identity=[regex]::Match($badging,"package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'")
    if(-not $identity.Success -or $identity.Groups[1].Value -ne $app.package){throw 'Package identity changed.'}
    $versionCode=[long]$identity.Groups[2].Value
    $hash=(Get-FileHash -LiteralPath $resolved -Algorithm SHA256).Hash.ToLowerInvariant()
    if($versionCode -lt [long]$app.versionCode -or ($versionCode -eq [long]$app.versionCode -and $hash -ne $app.sha256)){throw 'Version rollback or different bytes at the same version code.'}
    $app.apk=[IO.Path]::GetFileName($resolved)
    $app.sha256=$hash
    $app.versionCode=$versionCode
    $app.version=$identity.Groups[3].Value
    $app.preview=$app.version -match '(?i)preview'
    if($app.sourceArchive){
        $receiptPath=Join-Path (Split-Path $expectedRoot -Parent) '.private\validated-delivery.json'
        $receipt=Get-Content -Raw -LiteralPath $receiptPath | ConvertFrom-Json
        if($receipt.apkSha256 -ne $hash){throw 'GPL source receipt does not match the APK.'}
        $source=(Resolve-Path -LiteralPath $receipt.sourcePath).Path
        if([IO.Path]::GetDirectoryName($source) -ne $expectedRoot){throw 'Source archive outside release artifacts.'}
        $sourceHash=(Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash.ToLowerInvariant()
        if($sourceHash -ne $receipt.sourceSha256){throw 'GPL source archive hash mismatch.'}
        $app.sourceArchive=[IO.Path]::GetFileName($source)
        $app.sourceSha256=$sourceHash
    }
    [IO.File]::WriteAllText($catalogPath,($catalog | ConvertTo-Json -Depth 20)+"`n",[Text.UTF8Encoding]::new($false))
    if($StageOnly){Write-Host 'Verified APK metadata staged only. Catalog build/verification and publication remain pending.'; return}
    $linuxRoot=(& wsl -d Ubuntu -- wslpath -a $root).Trim()
    & wsl -d Ubuntu -- python3 "$linuxRoot/scripts/build_catalog.py"
    if($LASTEXITCODE -ne 0){throw 'Public catalog build failed; existing hosted release is unchanged.'}
    & wsl -d Ubuntu -- python3 "$linuxRoot/scripts/verify_public.py"
    if($LASTEXITCODE -ne 0){throw 'Public catalog verification failed; existing hosted release is unchanged.'}
    if($PrepareOnly){Write-Host 'Catalog prepared and verified locally; not published.'; return}
    Push-Location $root
    try {
        & git add -- catalog.json public
        if($LASTEXITCODE -ne 0){throw 'Unable to stage the public catalog.'}
        & git diff --cached --quiet
        if($LASTEXITCODE -eq 1){
            & git commit -m "Publish $Project $($app.version)"
            if($LASTEXITCODE -ne 0){throw 'Unable to commit the public catalog.'}
        } elseif($LASTEXITCODE -ne 0){throw 'Unable to inspect public catalog changes.'}
        & git push origin main
        if($LASTEXITCODE -ne 0){throw 'Catalog push failed. Firebase delivery, if completed, is separate.'}
        Write-Host 'Catalog pushed. GitHub Pages deploys after its verification workflow passes.'
        & (Join-Path $PSScriptRoot 'Sync-CustomSite.ps1')
        if($LASTEXITCODE -ne 0){throw 'Catalog pushed, but custom-site deployment is incomplete.'}
    } finally {Pop-Location}
} finally {
    if($locked){$mutex.ReleaseMutex()}
    $mutex.Dispose()
}
