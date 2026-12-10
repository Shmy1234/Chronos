$ErrorActionPreference = 'Stop'
$repo = 'C:\dev\portfolio\Chronos'
$branch = 'agent/v01-base'
$body = 'C:\dev\portfolio\.factory\state\chronos-finish-pr-body.md'
$log = 'C:\dev\portfolio\.factory\state\push-Chronos-finish.log'
& {
  $login = gh api user --jq .login
  if ($LASTEXITCODE -ne 0 -or $login -ne 'Shmy1234') { throw 'ABORT: active gh account is not Shmy1234' }
  Set-Location -LiteralPath $repo
  if ((git branch --show-current) -ne $branch) { throw 'ABORT: expected agent/v01-base' }
  if (git status --porcelain) { throw 'ABORT: commit the reviewed work before pushing; see handoff/commit-plan.md' }
  if ($LASTEXITCODE -ne 0) { throw 'ABORT: could not inspect Git status' }
  Copy-Item -LiteralPath (Join-Path $repo 'handoff/chronos-finish-pr-body.md') -Destination $body
  git push -u origin $branch
  if ($LASTEXITCODE -ne 0) { throw 'ABORT: push refused' }
  $existing = gh pr list --repo 'Shmy1234/Chronos' --head $branch --state open --json number --jq '.[0].number'
  if ($LASTEXITCODE -ne 0) { throw 'ABORT: could not inspect existing PRs' }
  if ($existing) {
    gh pr edit $existing --repo 'Shmy1234/Chronos' --title 'v1: finish and polish' --body-file $body
  } else {
    gh pr create --repo 'Shmy1234/Chronos' --base main --head $branch --title 'v1: finish and polish' --body-file $body
  }
  if ($LASTEXITCODE -ne 0) { throw 'ABORT: PR creation/update failed' }
  $pr = gh pr view $branch --repo 'Shmy1234/Chronos' --json number --jq .number
  if ($LASTEXITCODE -ne 0) { throw 'ABORT: could not locate PR' }
  gh pr edit $pr --repo 'Shmy1234/Chronos' --add-label 'protected-change'
  if ($LASTEXITCODE -ne 0) { throw 'ABORT: protected-change label failed' }
  "OPENED Chronos #$pr"
} *>&1 | Tee-Object -FilePath $log
