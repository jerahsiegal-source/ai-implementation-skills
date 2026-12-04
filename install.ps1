# Links every skill in this repo into Claude Code and Codex, and sets up your
# private personal folder. Run again any time; `git pull` then updates all projects.
#   .\install.ps1          link with junctions (recommended, no admin needed)
#   .\install.ps1 -Copy    copy instead of link
param(
  [switch]$Copy,
  [ValidateSet("Both", "Claude", "Codex")][string]$Target = "Both",
  [string[]]$Skills,
  [string]$InstallHome = $(if ($env:AI_SKILLS_INSTALL_HOME) { $env:AI_SKILLS_INSTALL_HOME } else { $HOME })
)
$ErrorActionPreference = "Stop"

$Repo = $PSScriptRoot
$ClaudeSkills = Join-Path $InstallHome ".claude\skills"
$CodexSkills = Join-Path $InstallHome ".agents\skills"
$Targets = switch ($Target) {
  "Both" { $ClaudeSkills; $CodexSkills }
  "Claude" { $ClaudeSkills }
  "Codex" { $CodexSkills }
}
$Personal = Join-Path $InstallHome ".ai-skills\personal"
$Packages = @(Get-ChildItem -Directory -LiteralPath "$Repo\skills" | Where-Object Name -ne "_template")
foreach ($name in $Skills) {
  if ($name -notin $Packages.Name) { throw "Unknown package: $name" }
}
if ($Skills) { $Packages = @($Packages | Where-Object Name -in $Skills) }

foreach ($skillRoot in $Targets) {
  New-Item -ItemType Directory -Force -Path $skillRoot | Out-Null
  $Packages | ForEach-Object {
    $dest = Join-Path $skillRoot $_.Name
    $source = $_.FullName
    if ($skillRoot -eq $CodexSkills) {
      $variant = Join-Path $Repo "codex\skills\$($_.Name)"
      if (Test-Path -LiteralPath (Join-Path $variant 'SKILL.md') -PathType Leaf) {
        $source = $variant
      }
    }
    $existing = Get-Item -LiteralPath $dest -ErrorAction SilentlyContinue
    if ($existing -and -not $existing.LinkType) {
      Write-Host "skip  $dest (a real folder is already there; move it to install this one)"
      return
    }
    if ($existing) {
      $expected = @($_.FullName, $source)
      $linkTarget = [string]($existing.Target | Select-Object -First 1)
      if ($linkTarget -and -not [IO.Path]::IsPathRooted($linkTarget)) {
        $linkTarget = Join-Path $skillRoot $linkTarget
      }
      if ($existing.LinkType -notin @("Junction", "SymbolicLink") -or @($existing.Target).Count -ne 1 -or
          $linkTarget -notin $expected) {
        Write-Host "skip  $dest (already links to another source)"
        return
      }
      $existing.Delete()
    }
    if ($Copy) { Copy-Item -Recurse -LiteralPath $source -Destination $dest }
    else { New-Item -ItemType Junction -Path $dest -Target $source | Out-Null }
    Write-Host "ok    $dest"
  }
}

if ($Skills) { return }

if (-not (Test-Path "$Personal\taste.md")) {
  New-Item -ItemType Directory -Force -Path "$Personal\styles" | Out-Null
  Copy-Item "$Repo\skills\design-kit\personal-template\taste.md" "$Personal\taste.md"
  Write-Host "made  $Personal\taste.md (private, edit it to set your taste)"
} else {
  Write-Host "keep  $Personal\taste.md (already set up)"
}
