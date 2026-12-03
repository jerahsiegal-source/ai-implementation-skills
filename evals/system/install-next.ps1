# Install the work-loop and review skills from a branch as test copies named
# work-loop-next and review-next, beside the versions you already have.
#   .\evals\system\install-next.ps1                     from origin/claude/project-thread-y5jnln
#   .\evals\system\install-next.ps1 -Ref <branch>       from another branch or commit
#   .\evals\system\install-next.ps1 -Remove             take the test copies out again
param([string]$Ref = "origin/claude/project-thread-y5jnln", [switch]$Remove)
$ErrorActionPreference = "Stop"
$Repo = (Resolve-Path "$PSScriptRoot\..\..").Path
$Targets = @("$HOME\.claude\skills", "$HOME\.agents\skills")
$Skills = @("work-loop", "review")

if ($Remove) {
  foreach ($t in $Targets) { foreach ($s in $Skills) {
    $d = Join-Path $t "$s-next"
    if (Test-Path $d) { Remove-Item -Recurse -Force $d; Write-Host "removed $d" }
  } }
  return
}

git -C $Repo fetch -q origin
$Tmp = Join-Path ([IO.Path]::GetTempPath()) ("skills-next-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $Tmp | Out-Null
$Zip = Join-Path $Tmp "next.zip"
git -C $Repo archive --format=zip -o $Zip $Ref ($Skills | ForEach-Object { "skills/$_" })
Expand-Archive -Path $Zip -DestinationPath $Tmp

foreach ($s in $Skills) {
  $d = Join-Path $Tmp "skills\$s"
  Remove-Item -Recurse -Force (Join-Path $d "evals") -ErrorAction SilentlyContinue
  # Rename the skill and every slash command that points at these two skills.
  Get-ChildItem -Recurse -File $d -Include *.md, *.yaml | ForEach-Object {
    $text = [IO.File]::ReadAllText($_.FullName)
    $text = [regex]::Replace($text, '(?m)^name: (work-loop|review)\s*$', 'name: $1-next')
    $text = [regex]::Replace($text, '(?<![\w./-])([/$])(work-loop|review)\b(?!-next|/)', '$1$2-next')
    $text = [regex]::Replace($text, '((?:\.\./)+)(work-loop|review)/', '$1$2-next/')
    $text = [regex]::Replace($text, '(?m)^(\s*display_name: "[^"]*)"', '$1 (next)"')
    $text = [regex]::Replace($text, '(?m)^(\s*allow_implicit_invocation:) true', '$1 false')
    $text = [regex]::Replace($text, '(?m)^description: ', 'description: TEST COPY of the next version. Use only when the user types the -next command. ')
    [IO.File]::WriteAllText($_.FullName, $text)
  }
  foreach ($t in $Targets) {
    New-Item -ItemType Directory -Force -Path $t | Out-Null
    $dest = Join-Path $t "$s-next"
    if (Test-Path $dest) { Remove-Item -Recurse -Force $dest }
    Copy-Item -Recurse $d $dest
    Write-Host "ok    $dest"
  }
}
Remove-Item -Recurse -Force $Tmp
Write-Host 'Use /work-loop-next and /review-next ($work-loop-next and $review-next in Codex).'
