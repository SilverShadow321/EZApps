param(
    [string]$SourceRef,
    [switch]$Wait
)
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
if(-not $SourceRef){
    $SourceRef=(& git -C $root rev-parse HEAD).Trim()
    if($LASTEXITCODE -ne 0){throw 'Unable to read the catalog commit.'}
}
if($SourceRef -notmatch '^[a-f0-9]{40}$'){throw 'Use the exact published EZApps commit SHA.'}
$published=(& gh api "repos/SilverShadow321/EZApps/commits/$SourceRef" --jq .sha)
if($LASTEXITCODE -ne 0 -or $published -ne $SourceRef){throw 'The source commit is not available on GitHub. Push it first.'}
$started=[DateTimeOffset]::UtcNow
& gh workflow run pages.yml --repo SilverShadow321/EZAppsSite -f "source_ref=$SourceRef"
if($LASTEXITCODE -ne 0){throw 'Original catalog publication is separate; ezapp.store deployment could not be queued.'}
Write-Host "ezapp.store deployment queued for $SourceRef (the same reviewed public catalog)."
if(-not $Wait){
    Write-Host 'Deployment is not yet verified live: https://github.com/SilverShadow321/EZAppsSite/actions'
    return
}
$deadline=$started.AddMinutes(15)
while([DateTimeOffset]::UtcNow -lt $deadline){
    $raw=& gh api 'repos/SilverShadow321/EZAppsSite/actions/workflows/pages.yml/runs?per_page=30'
    if($LASTEXITCODE -ne 0){throw 'Unable to read the custom-site deployment result.'}
    $run=@(($raw | ConvertFrom-Json).workflow_runs | Where-Object {
        $_.display_title -eq "Publish ezapp.store - $SourceRef" -and
        [DateTimeOffset]::Parse($_.created_at) -ge $started.AddSeconds(-5)
    } | Sort-Object id -Descending | Select-Object -First 1)
    if($run.Count -gt 0 -and $run[0].status -eq 'completed'){
        if($run[0].conclusion -ne 'success'){throw "Custom-site deployment failed: $($run[0].html_url)"}
        Write-Host "Custom-site deployment passed: $($run[0].html_url)"
        Write-Host 'Verify HTTPS and the live download hashes separately before claiming the site is live.'
        return
    }
    Write-Host 'Waiting for ezapp.store verification/deployment...'
    Start-Sleep -Seconds 15
}
throw 'Custom-site deployment was queued but did not finish within 15 minutes. Check GitHub Actions.'
