"""Local package/inventory checks for the T3 loop skills; no model calls or behavioral claims."""

import json
import re
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
PACKAGES = {
    "t3-loop2": {
        "references": {"orchestration.md", "planner.md", "reviewer-brief.md"},
        "inventory": "orchestration.md",
        "checkpoints": [
            ("claude-opus-5-5", "effort", "medium"),
            ("claude-fable-5-2", "effort", "high"),
            ("gpt-6.2-astra", "reasoningEffort", "high"),
        ],
    },
    "t3-loop": {
        "references": {"reviewer-brief.md"},
        "team": {
            ("gpt-6.3-astra", "reasoningEffort", "medium"),
            ("gpt-6.1-terra", "reasoningEffort", "medium"),
            ("gemini-helium", "thought_level", "high"),
            ("claude-opus-5-5", "effort", "high"),
        },
    },
}
# Verified live with orchestrator_capabilities after model-catalog.json was captured:
# gpt-6.3-astra on 2026-12-11, gemini-helium on 2026-12-19.
LATER_MODELS = {
    "gpt-6.3-astra": {
        "id": "gpt-6.3-astra",
        "providers": ["codex", "codex_2"],
        "options": [{"id": "reasoningEffort", "default": "low",
                     "values": ["low", "medium", "high", "xhigh", "max", "ultra", "persistent"]}],
    },
    "gemini-helium": {
        "id": "gemini-helium",
        "providers": ["antigravity"],
        "options": [{"id": "thought_level", "default": "high",
                     "values": ["low", "medium", "high", "xhigh"]}],
    },
}
SHARED_CHECKPOINTS = [
    ("claude-haiku-5-5", "effort", "low"),
    ("claude-sonnet-5-5", "effort", "medium"),
    ("gpt-6-luna", "reasoningEffort", "low"),
    ("gpt-6.1-terra", "reasoningEffort", "medium"),
    ("gpt-6.2-sol", "reasoningEffort", "medium"),
]


def check(condition, message):
    if not condition:
        raise SystemExit(f"FAIL: {message}")


catalog = json.loads((ROOT / "evals/t3-loop/model-catalog.json").read_text(encoding="utf-8"))
base_models = {model["id"]: model for model in catalog["models"]}
enabled = [p for p in catalog["providers"] if p["canRunChildTask"]]
check(set().union(*(set(p["modelIds"]) for p in enabled)) == set(base_models), "Provider/model mismatch")

for name, spec in PACKAGES.items():
    package = ROOT / "t3/skills" / name
    entry = (package / "SKILL.md").read_text(encoding="utf-8")
    frontmatter = re.match(r"\A---\n(.*?)\n---\n", entry, re.S)
    check(frontmatter is not None, f"{name}: missing YAML frontmatter")
    metadata = yaml.safe_load(frontmatter[1])
    check(metadata["name"] == name, f"{name}: skill name/folder mismatch")
    check(isinstance(metadata["description"], str) and 0 < len(metadata["description"]) <= 1024,
          f"{name}: invalid description")
    check(metadata.get("disable-model-invocation") is True, f"{name}: missing explicit-only metadata")
    policy = yaml.safe_load((package / "agents/openai.yaml").read_text(encoding="utf-8"))
    check(policy["policy"]["allow_implicit_invocation"] is False, f"{name}: missing Codex invocation policy")
    check({p.name for p in (package / "references").glob("*.md")} == spec["references"],
          f"{name}: reference set differs")
    check(len(list(package.rglob("SKILL.md"))) == 1, f"{name}: extra SKILL.md")
    for reference in spec["references"]:
        check(f"references/{reference}" in entry, f"{name}: undiscoverable reference {reference}")
    for path in package.rglob("*.md"):
        content = path.read_text(encoding="utf-8")
        for target in re.findall(r"\]\(([^)]+)\)", content):
            if "://" in target or target.startswith("#"):
                continue
            check(not target.startswith("../../"),
                  f"{name}: link leaves the package and breaks once installed: {path.name}: {target}")
            check((path.parent / target.split("#")[0]).exists(), f"{name}: broken link: {path.name}: {target}")

    if "team" in spec:  # the entry names only the models it uses
        team = set(re.findall(r"^\| [^|]+ \| `([^`]+)` \| `([^`]+): ([^`]+)` \|", entry, re.M))
        check(team == spec["team"], f"{name}: team table differs")
        for model_id, control, value in team:
            model = base_models.get(model_id) or LATER_MODELS[model_id]
            options = {o["id"]: o for o in model["options"]}
            check(value in options[control]["values"], f"{name}: unsupported setting {model_id} {control}={value}")
        print(f"PASS {name}: metadata, references, links, {len(team)} team models and settings")
        continue

    inventory = (package / "references" / spec["inventory"]).read_text(encoding="utf-8")
    rows = re.findall(r"^\| `([^`]+)` \| `([^`]+): ([^`]+)` \|", inventory, re.M)
    listed = {row[0] for row in rows}
    models = dict(base_models)
    models.update({m: LATER_MODELS[m] for m in listed if m in LATER_MODELS})
    check(len(rows) == len(listed) == len(models), f"{name}: inventory row count mismatch")
    check(listed == set(models), f"{name}: inventory model set mismatch")
    for model_id, control, value in rows:
        option = next((o for o in models[model_id].get("options", []) if o["id"] == control), None)
        check(option is not None, f"{name}: unknown control {model_id}/{control}")
        check(str(option.get("default")).lower() == value, f"{name}: wrong default {model_id}/{control}")
    for model_id, control, value in spec["checkpoints"] + SHARED_CHECKPOINTS:
        check(model_id in models, f"{name}: required model missing from inventory: {model_id}")
        options = {o["id"]: o for o in models[model_id]["options"]}
        check(value in options[control]["values"], f"{name}: unsupported setting {model_id} {control}={value}")
        check(f"`{model_id}`" in inventory, f"{name}: required model not named: {model_id}")
    print(f"PASS {name}: metadata, {len(spec['references'])} references, links, "
          f"{len(rows)} model IDs/defaults, required settings")
