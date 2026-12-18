"""API-price cost from token counts. Unknown model -> None (shown as unknown, never guessed)."""
import json
import re
from pathlib import Path

_PATH = Path(__file__).with_name("pricing.json")
_DATA = None


def data():
    global _DATA
    if _DATA is None:
        _DATA = json.loads(_PATH.read_text(encoding="utf-8"))
    return _DATA


def normalize_model(model):
    if not model:
        return None
    m = model.strip().lower()
    m = re.sub(r"\[.*?\]$", "", m)            # claude-opus-5-5[1m]
    m = re.sub(r"-\d{8}$", "", m)             # date suffixes
    m = m.replace("anthropic.", "").replace("us.anthropic.", "")
    return m


def provider_of(model):
    m = normalize_model(model) or ""
    if m.startswith("claude") or m in ("opus", "sonnet", "haiku", "fable"):
        return "anthropic"
    if m.startswith(("gpt", "o1", "o3", "o4", "codex")):
        return "openai"
    if m.startswith("gemini"):
        return "google"
    return None


_T3 = None
T3_PREFIXES = ["", "openai/", "anthropic/", "gemini/", "vertex_ai/", "azure_ai/", "azure/"]


def _t3_rates():
    """T3 Code's own rate table (~/.t3/userdata/usage-model-rates.json), used for models pricing.json lacks."""
    global _T3
    if _T3 is None:
        _T3 = {}
        from . import config
        p = config.T3_HOME / "userdata" / "usage-model-rates.json"
        try:
            _T3 = json.loads(p.read_text(encoding="utf-8")).get("document") or {}
        except (OSError, ValueError):
            _T3 = {}
    return _T3


def rates(model):
    m = normalize_model(model) or ""
    r = data()["models"].get(m)
    if r:
        return r
    t3 = _t3_rates()
    for pre in T3_PREFIXES:
        e = t3.get(pre + m)
        if e and e.get("input_cost_per_token") is not None:
            inp = e["input_cost_per_token"] * 1e6
            return {
                "input": inp, "output": (e.get("output_cost_per_token") or 0) * 1e6,
                "cache_read": (e.get("cache_read_input_token_cost") if e.get("cache_read_input_token_cost") is not None else e["input_cost_per_token"]) * 1e6,
                "cache_write": (e.get("cache_creation_input_token_cost") or e["input_cost_per_token"]) * 1e6,
                "source": f"T3 rate table ({pre + m})",
            }
    return None


def cost(model, tokens_in=0, tokens_out=0, cache_read=0, cache_write=0, cache_write_1h=0):
    """tokens_in excludes cached tokens (uncached input). Returns USD or None if the model has no price row.
    cache_write_1h: the part of cache_write written with a 1-hour TTL, billed at 2x input instead of 1.25x."""
    r = rates(model)
    if r is None:
        return None
    extra_1h = (cache_write_1h or 0) * max(2 * r["input"] - r["cache_write"], 0)
    return (
        (tokens_in or 0) * r["input"]
        + (tokens_out or 0) * r["output"]
        + (cache_read or 0) * r["cache_read"]
        + (cache_write or 0) * r["cache_write"]
        + extra_1h
    ) / 1_000_000


def cost_of(model, u):
    return cost(model, u.get("tokens_in"), u.get("tokens_out"), u.get("tokens_cache_read"), u.get("tokens_cache_write"), u.get("tokens_cache_write_1h"))


def subscription_shares(per_model):
    """Per provider: API-price cost of that provider's models and its share of your plan (None if the plan isn't set)."""
    by = {}
    for model, u in (per_model or {}).items():
        c = cost_of(model, u)
        p = provider_of(model) or "unknown"
        e = by.setdefault(p, {"provider": p, "cost_usd": 0.0, "share": None, "unpriced": []})
        if c is None:
            if (u.get("tokens_total") or 0) > 0:
                e["unpriced"].append(model)
        else:
            e["cost_usd"] += c
    for e in by.values():
        if not e["unpriced"]:
            e["share"] = subscription_share(e["provider"], e["cost_usd"])
    return sorted(by.values(), key=lambda e: -e["cost_usd"])


def subscription_share(provider, cost_usd):
    """Share of a plan's monthly API-equivalent value, or None if you haven't set the plan up."""
    if cost_usd is None or not provider:
        return None
    sub = data().get("subscriptions", {}).get(provider) or {}
    value = sub.get("api_value_usd_per_month")
    if not value:
        return None
    return cost_usd / value
