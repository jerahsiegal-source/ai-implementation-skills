"""Local package/inventory checks; no model calls or behavioral claims."""

import json
import re
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
PACKAGE = ROOT / "t3/skills/t3-loop"
REFERENCES = {
    "strategy-verification.md", "strategic-review.md", "technical-review.md",
    "review-standards.md", "model-capabilities.md",
}


def check(condition, message):
    if not condition:
        raise SystemExit(message)


entry = (PACKAGE / "SKILL.md").read_text(encoding="utf-8")
frontmatter = re.match(r"\A---\n(.*?)\n---\n", entry, re.S)
check(frontmatter is not None, "Missing YAML frontmatter")
metadata = yaml.safe_load(frontmatter[1])
check(metadata["name"] == PACKAGE.name, "Skill name/folder mismatch")
check(isinstance(metadata["description"], str) and 0 < len(metadata["description"]) <= 1024,
      "Invalid description")
check(metadata.get("disable-model-invocation") is True, "Missing explicit-only metadata")
policy = yaml.safe_load((PACKAGE / "agents/openai.yaml").read_text(encoding="utf-8"))
check(policy["policy"]["allow_implicit_invocation"] is False, "Missing Codex invocation policy")
check({p.name for p in (PACKAGE / "references").glob("*.md")} == REFERENCES,
      "Reference set differs from contract")
check(len(list(PACKAGE.rglob("SKILL.md"))) == 1, "Internal subskill registered publicly")

for reference in REFERENCES:
    check(f"references/{reference}" in entry, f"Undiscoverable reference: {reference}")
for path in list(PACKAGE.rglob("*.md")) + [ROOT / "t3/README.md"]:
    content = path.read_text(encoding="utf-8")
    for target in re.findall(r"\]\(([^)]+)\)", content):
        if "://" not in target and not target.startswith("#"):
            check((path.parent / target.split("#")[0]).exists(), f"Broken link: {path}: {target}")

catalog = json.loads((ROOT / "evals/t3-loop/model-catalog.json").read_text(encoding="utf-8"))
models = {model["id"]: model for model in catalog["models"]}
inventory = (PACKAGE / "references/model-capabilities.md").read_text(encoding="utf-8")
rows = re.findall(r"^\| `([^`]+)` \| `([^`]+): ([^`]+)` \|", inventory, re.M)
check(len(rows) == len(models) == catalog["uniqueEnabledModels"], "Inventory row count mismatch")
check({row[0] for row in rows} == set(models), "Inventory model set mismatch")
for model_id, control, value in rows:
    option = next((o for o in models[model_id].get("options", []) if o["id"] == control), None)
    check(option is not None, f"Unknown control: {model_id}/{control}")
    actual = str(option.get("default")).lower()
    check(actual == value, f"Wrong default: {model_id}/{control}")
enabled = [p for p in catalog["providers"] if p["canRunChildTask"]]
check(set().union(*(set(p["modelIds"]) for p in enabled)) == set(models), "Provider/model mismatch")
for model_id, control, value in [
    ("claude-opus-5-5", "effort", "medium"),
    ("claude-fable-5-2", "effort", "high"),
    ("gpt-6.2-astra", "reasoningEffort", "high"),
    ("claude-haiku-5-5", "effort", "low"),
    ("claude-sonnet-5-5", "effort", "medium"),
    ("gpt-6-luna", "reasoningEffort", "low"),
    ("gpt-6.1-terra", "reasoningEffort", "medium"),
]:
    options = {o["id"]: o for o in models[model_id]["options"]}
    check(value in options[control]["values"], f"Unsupported checkpoint: {model_id}")
for model_id in ("claude-opus-5-5", "claude-fable-5-2", "claude-haiku-5-5", "claude-sonnet-5-5"):
    options = {o["id"]: o for o in models[model_id]["options"]}
    for control in ("ultracode", "fastMode"):
        if control in options:
            check(False in options[control]["values"], f"Cannot disable {control}: {model_id}")

print(f"PASS: entrypoint, invocation policies, five references, links, "
      f"{len(models)} model IDs/defaults, {len(enabled)} enabled providers and checkpoint options")
