"""Core checks on synthetic fixtures (no real run data needed). Run: python -m unittest -v"""
import json
import os
import tempfile
import time
import unittest
from pathlib import Path

from evalapp import adherence, loopstate, pricing, quality, timeline
from evalapp.importers import claude, codex

T0 = "2026-12-01T10:00:00.000Z"


def ts(minutes):
    h, m = divmod(minutes, 60)
    return f"2026-12-01T{10 + h:02d}:{m:02d}:00.000Z"


def write_jsonl(path, rows):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(json.dumps(r) for r in rows) + "\n", encoding="utf-8")


def asst(minute, mid, model, usage, content):
    return {"type": "assistant", "timestamp": ts(minute), "cwd": "C:/proj", "message": {"id": mid, "model": model, "usage": usage, "content": content}}


def user(minute, content, **extra):
    return {"type": "user", "timestamp": ts(minute), "cwd": "C:/proj", "message": {"role": "user", "content": content}, **extra}


U = lambda i, o, cr=0, cw=0: {"input_tokens": i, "output_tokens": o, "cache_read_input_tokens": cr, "cache_creation_input_tokens": cw}


class Fixture:
    """A Claude Code work-loop session that stops early at D2, with one reviewer subagent."""

    def __init__(self):
        self.tmp = tempfile.TemporaryDirectory()
        root = Path(self.tmp.name)
        self.home = root / ".claude"
        self.proj = self.home / "projects" / "C--proj"
        self.loop = root / "proj" / "loop"
        self.loop.mkdir(parents=True)
        (self.loop / "done.json").write_text(json.dumps([
            {"id": "D1", "item": "first thing", "check": "c", "kind": "code", "status": "pass", "attempts": 1, "evidence": "loop/evidence/D1.txt"},
            {"id": "D2", "item": "second thing", "check": "c", "kind": "code", "status": "blocked", "attempts": 2, "evidence": ""},
        ]), encoding="utf-8")
        (self.loop / "now.md").write_text("Phase: build\nNext: D2 blocked on owner credentials\n", encoding="utf-8")
        (self.loop / "progress.md").write_text("## Blocked\n- D2: needs owner credentials (stop-and-ask gate)\n", encoding="utf-8")
        loopdir = str(self.loop).replace("\\", "/")
        sess = self.proj / "sess1.jsonl"
        rows = [
            user(0, "build INTENT.md /work-loop"),
            user(0, [{"type": "text", "text": "Base directory for this skill: C:\\Users\\x\\.claude\\skills\\work-loop\n# Work Loop"}], isMeta=True),
            # one message, usage repeated on two content blocks: must count once
            asst(1, "m1", "claude-opus-5-5", U(100, 50, 1000, 200), [{"type": "text", "text": "Planning."}]),
            asst(1, "m1", "claude-opus-5-5", U(100, 50, 1000, 200), [{"type": "tool_use", "id": "t1", "name": "Write", "input": {"file_path": f"{loopdir}/now.md", "content": "x"}}]),
            user(2, [{"type": "tool_result", "tool_use_id": "t1", "content": "ok"}]),
            asst(5, "m2", "claude-opus-5-5", U(10, 20, 2000, 0), [{"type": "tool_use", "id": "t2", "name": "Bash", "input": {"command": "python -m unittest"}}]),
            user(6, [{"type": "tool_result", "tool_use_id": "t2", "content": "OK"}]),
            asst(7, "m3", "claude-opus-5-5", U(5, 5, 100, 0), [{"type": "tool_use", "id": "t3", "name": "Agent", "input": {"description": "Fresh reviewer", "prompt": "Review the diff using the reviewer brief", "subagent_type": "general-purpose", "model": "opus"}}]),
            user(20, [{"type": "tool_result", "tool_use_id": "t3", "content": "VERDICT: CHANGES"}], toolUseResult={"agentId": "abc", "status": "completed"}),
            asst(21, "m4", "claude-opus-5-5", U(5, 30, 100, 0), [{"type": "text", "text": "Stopped at the owner gate: D2 needs your credentials."}]),
        ]
        write_jsonl(sess, rows)
        sub = self.proj / "sess1" / "subagents" / "agent-abc.jsonl"
        write_jsonl(sub, [
            user(8, "Review the diff"),
            asst(9, "s1", "claude-opus-5-5", U(40, 60, 500, 100), [{"type": "text", "text": "Looking."}]),
            asst(19, "s2", "claude-opus-5-5", U(4, 80, 600, 0), [{"type": "text", "text": "Score 6/10. VERDICT: CHANGES. F1 should: missing test."}]),
        ])
        (sub.with_suffix(".meta.json")).write_text(json.dumps({"model": "claude-opus-5-5"}), encoding="utf-8")
        old = time.time() - 86400
        for f in (sess, sub):
            os.utime(f, (old, old))
        self.session = sess

    def close(self):
        self.tmp.cleanup()


class ClaudeImport(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fx = Fixture()
        cls.r, cls.agents = claude.parse_session(cls.fx.home, cls.fx.proj, cls.fx.session)

    @classmethod
    def tearDownClass(cls):
        cls.fx.close()

    def test_usage_deduped_by_message(self):
        lead = next(a for a in self.agents if a["agent_id"] == "lead")
        # m1 counted once: 100+10+5+5 input, 50+20+5+30 output
        self.assertEqual(lead["tokens_in"], 120)
        self.assertEqual(lead["tokens_out"], 105)

    def test_agent_tokens_add_up_to_run_total(self):  # D7
        self.assertEqual(sum(a["tokens_total"] for a in self.agents), self.r["tokens_total"])
        self.assertEqual(len(self.agents), 2)

    def test_reviewer_detected(self):
        rev = [a for a in self.agents if a["role"] == "reviewer"]
        self.assertEqual(len(rev), 1)
        self.assertTrue(self.r["review_ran"])
        self.assertIn("CHANGES", self.r["review_summary"] or "")

    def test_skill_and_loop_folder_written(self):
        self.assertEqual(self.r["skill"], "work-loop")
        written = [d.lower() for d in self.r["details"]["loop_written"]]
        self.assertIn(str(self.fx.loop).lower(), written)

    def test_early_stop_flagged_at_right_step(self):  # D4
        loop = loopstate.read_loop(self.r["details"]["loop_written"][0])
        checks, reached, step, reason, rule = adherence.evaluate(self.r, self.agents, loop)
        self.assertEqual(reached, 0)
        self.assertIn("D2", step)
        self.assertIn("1/2", step)
        self.assertIn("gate", reason)
        end = next(c for c in checks if c["key"] == "end")
        self.assertEqual(end["status"], "no")

    def test_proof_is_partial(self):
        loop = loopstate.read_loop(self.r["details"]["loop_written"][0])
        proven, score, note, detail = quality.assess(self.r, self.agents, loop)
        self.assertEqual(proven, "partial")  # tests ran, but review said CHANGES and D2 not passed
        self.assertEqual(score, 6.0)


class T3LoopRounds(unittest.TestCase):
    def test_round_cap_counts_only_fable_and_astra(self):
        run = {"kind": "session", "skill": "t3-loop2", "skill_version": None, "status": "completed", "lead_model": "claude-sonnet-5-5", "details": {}}
        agents = [{"agent_id": "lead", "role": "lead", "model": "claude-sonnet-5-5"}]
        agents += [{"agent_id": f"f{i}", "role": "reviewer", "model": "claude-fable-5-2"} for i in range(3)]
        agents += [{"agent_id": f"a{i}", "role": "reviewer", "model": "gpt-6.2-astra"} for i in range(3)]
        agents += [{"agent_id": f"o{i}", "role": "reviewer", "model": "claude-opus-5-5"} for i in range(6)]
        checks, *_ = adherence.evaluate(run, agents, None)
        rounds = next(c for c in checks if c["key"] == "rounds")
        self.assertEqual(rounds["status"], "yes", rounds["observed"])
        review = next(c for c in checks if c["key"] == "review")
        self.assertEqual(review["status"], "yes")


class CodexDeltas(unittest.TestCase):
    def test_cumulative_totals_are_not_double_counted(self):
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "rollout-x.jsonl"

            def tc(t, inp, cached, out):
                return {"timestamp": t, "type": "event_msg", "payload": {"type": "token_count", "info": {"total_token_usage": {"input_tokens": inp, "cached_input_tokens": cached, "output_tokens": out, "total_tokens": inp + out}}}}
            write_jsonl(f, [
                {"timestamp": T0, "type": "session_meta", "payload": {"id": "s1", "cwd": "C:/proj", "originator": "codex_cli_rs"}},
                tc(ts(1), 1000, 400, 100),
                tc(ts(1), 1000, 400, 100),  # repeated cumulative line
                tc(ts(2), 3000, 2000, 300),
            ])
            sc = codex.scan(f)
            total = sum(u["tokens_in"] + u["tokens_out"] + u["tokens_cache_read"] for _, u, _m in sc["usage_events"])
            self.assertEqual(total, 3300)


class HarnessSessions(unittest.TestCase):
    def test_sessions_inside_eval_folders_are_harness_runs(self):
        from evalapp import config, ingest
        self.assertTrue(ingest._in_eval_folders(str(config.EVAL_ROOT / "codex-work-loop-completion" / "slash-goal" / "repo")))
        self.assertFalse(ingest._in_eval_folders(str(config.APP_DIR)))
        self.assertFalse(ingest._in_eval_folders(str(Path.home() / "market-research-studio")))


class Pricing(unittest.TestCase):
    def test_one_hour_cache_writes_cost_more(self):
        base = pricing.cost("claude-opus-5-5", 0, 0, 0, 1_000_000)
        with_1h = pricing.cost("claude-opus-5-5", 0, 0, 0, 1_000_000, 1_000_000)
        self.assertAlmostEqual(base, 5.0)       # 1.25 x $4
        self.assertAlmostEqual(with_1h, 8.0)    # 2 x $4

    def test_unknown_model_is_unknown_not_zero(self):
        self.assertIsNone(pricing.cost("made-up-model-9", 10, 10, 0, 0))


class LoopState(unittest.TestCase):
    def test_lenient_phase(self):
        for text, want in [("phase: build", "build"), ("| Phase | **review** |", "review"), ("Phase verification | x", "verification")]:
            self.assertEqual(loopstate.phase_from_now(text), want)

    def test_mentioned_folder_is_not_written(self):
        with tempfile.TemporaryDirectory() as d:
            lp = Path(d) / "loop"
            lp.mkdir()
            (lp / "done.json").write_text("[]")
            (lp / "now.md").write_text("phase: build")
            p = str(lp).replace("\\", "/")
            self.assertFalse(loopstate.is_write_command(f"cat {p}/now.md"))
            self.assertTrue(loopstate.is_write_command(f"echo hi > {p}/now.md"))
            self.assertTrue(loopstate.written_loop_dirs([f"echo hi > {p}/now.md"], d, [str(lp)]))


class Timeline(unittest.TestCase):
    def test_idle_gaps_become_waiting(self):
        from evalapp.common import parse_ts
        ev = [(parse_ts(ts(0)), "coding"), (parse_ts(ts(1)), "coding"), (parse_ts(ts(50)), "testing")]
        spans = timeline.build(ev, [], parse_ts(ts(0)), parse_ts(ts(51)))
        self.assertIn("waiting", [s["phase"] for s in spans])

    def test_plan_review_before_coding_does_not_turn_coding_into_fixes(self):
        from evalapp.common import parse_ts
        ev = [(parse_ts(ts(10)), "coding"), (parse_ts(ts(12)), "testing"), (parse_ts(ts(30)), "coding")]
        plan_review = (parse_ts(ts(1)), parse_ts(ts(5)))
        code_review = (parse_ts(ts(20)), parse_ts(ts(25)))
        secs = timeline.seconds_by_phase(timeline.build(ev, [plan_review, code_review], parse_ts(ts(0)), parse_ts(ts(32))))
        self.assertEqual(secs.get("coding"), 120)   # 10->12 is coding, not fixes
        self.assertEqual(secs.get("fixes"), 120)    # 30->32 after the code review

    def test_every_token_lands_in_a_phase(self):  # D7
        from evalapp.common import parse_ts
        ev = [(parse_ts(ts(0)), "coding"), (parse_ts(ts(1)), "coding"), (parse_ts(ts(50)), "testing")]
        spans = timeline.build(ev, [], parse_ts(ts(0)), parse_ts(ts(51)))
        usage = [(parse_ts(ts(m)), {"tokens_in": 10, "tokens_out": 1}) for m in (0, 20, 40, 50, 70)]  # 20/40 fall in the idle gap, 70 after the end
        phases = timeline.tokens_by_phase(spans, usage)
        self.assertEqual(sum(p["tokens_total"] for p in phases), 55)

    def test_no_token_figures_gives_no_phase_zeros(self):  # review R2
        from evalapp.common import parse_ts
        ev = [(parse_ts(ts(0)), "testing"), (parse_ts(ts(5)), "testing")]
        spans = timeline.build(ev, [], parse_ts(ts(0)), parse_ts(ts(6)))
        usage = [(parse_ts(ts(m)), {"tokens_in": None, "tokens_out": None}) for m in (1, 3)]
        self.assertEqual(timeline.tokens_by_phase(spans, usage), [])


if __name__ == "__main__":
    unittest.main()


class ReviewFixes(unittest.TestCase):
    """Guards for the round-1 review findings."""

    def test_no_token_records_means_unknown_cost_not_zero(self):  # F1
        from evalapp import ingest
        run = {"kind": "session", "tokens_total": 0, "tokens_in": 0, "cost_usd": 0.0, "cost_note": "API list price"}
        agents = [{"agent_id": "lead", "tokens_total": None, "cost_usd": 0.0}]
        ingest._unknown_when_unrecorded(run, agents)
        self.assertIsNone(run["cost_usd"])
        self.assertIsNone(run["tokens_total"])
        self.assertIsNone(agents[0]["cost_usd"])

    def test_running_session_is_read_again_after_it_stops_changing(self):  # F2
        from evalapp import ingest
        known = {"claude:a": 100.0, "claude:b": 100.0}
        self.assertFalse(ingest._unchanged("claude:a", 100.0, known, live={"claude:a"}))
        self.assertTrue(ingest._unchanged("claude:b", 100.0, known, live={"claude:a"}))

    def _opus_run(self, reviewers, subs_extra=()):
        run = {"kind": "session", "skill": "t3-loop-opus", "skill_version": None, "status": "completed", "lead_model": "claude-opus-5-5", "details": {}}
        return run, [{"agent_id": "lead", "role": "lead", "model": "claude-opus-5-5"}, *reviewers, *subs_extra]

    def test_opus_rounds_count_only_valid_reports(self):  # F3
        good = [{"agent_id": f"f{i}", "role": "reviewer", "model": "claude-fable-5-2", "status": "completed", "stop_note": "VERDICT: CHANGES"} for i in range(5)]
        failed = [{"agent_id": f"x{i}", "role": "reviewer", "model": "claude-fable-5-2", "status": "failed", "stop_note": "rate limited"} for i in range(4)]
        run, agents = self._opus_run(good + failed)
        checks, *_ = adherence.evaluate(run, agents, None)
        rounds = next(c for c in checks if c["key"] == "rounds")
        self.assertEqual(rounds["status"], "yes", rounds["observed"])

    def test_opus_tree_limit_is_concurrency_not_total(self):  # F4
        subs = [{"agent_id": f"b{i}", "role": "builder", "model": "claude-sonnet-5-5", "how": "depth 1",
                 "started_at": ts(i * 10), "ended_at": ts(i * 10 + 5)} for i in range(27)]
        run, agents = self._opus_run([], subs)
        checks, *_ = adherence.evaluate(run, agents, None)
        tree = next(c for c in checks if c["key"] == "tree")
        self.assertEqual(tree["status"], "yes", tree["observed"])
        busy = [{"agent_id": f"c{i}", "role": "builder", "model": "x", "how": "depth 1", "started_at": ts(0), "ended_at": ts(30)} for i in range(9)]
        run, agents = self._opus_run([], busy)
        checks, *_ = adherence.evaluate(run, agents, None)
        self.assertEqual(next(c for c in checks if c["key"] == "tree")["status"], "no")

    def test_score_line_without_out_of_ten_is_read(self):  # F5
        agents = [
            {"role": "reviewer", "model": "claude-fable-5-2", "ended_at": ts(1), "stop_note": "VERDICT: CHANGES\nSCORE: 6.0"},
            {"role": "reviewer", "model": "gpt-6.2-astra", "ended_at": ts(2), "stop_note": "Score: 8/10"},
            {"role": "reviewer", "model": "gpt-6.2-sol", "ended_at": ts(3), "stop_note": "overall 9/10"},
        ]
        score, src = quality.review_score(agents)
        self.assertEqual(score, 6.0, src)
        self.assertIn("Fable", src)

    def test_server_refuses_other_hosts(self):  # F6
        import http.client
        import threading
        from http.server import ThreadingHTTPServer
        from evalapp import server
        httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        port = httpd.server_address[1]
        t = threading.Thread(target=httpd.serve_forever, daemon=True)
        t.start()
        try:
            c = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
            c.request("GET", "/api/nope", headers={"Host": f"evil.example:{port}"})
            r = c.getresponse()
            self.assertEqual(r.status, 403)
            r.read()
            c.close()
        finally:
            httpd.shutdown()
            httpd.server_close()

    def test_plan_share_is_split_by_provider(self):  # F9
        per = {"claude-sonnet-5-5": {"tokens_in": 1_000_000, "tokens_out": 0, "tokens_total": 1_000_000},
               "gpt-6.2-astra": {"tokens_in": 1_000_000, "tokens_out": 0, "tokens_total": 1_000_000}}
        provs = {e["provider"] for e in pricing.subscription_shares(per)}
        self.assertEqual(provs, {"anthropic", "openai"})

    def test_prose_verdicts_count_and_score(self):  # F3/F5 follow-up
        r = [{"agent_id": "f1", "role": "reviewer", "model": "claude-fable-5-2", "status": "completed", "ended_at": ts(1),
              "stop_note": "**Engineering verdict:** sound, 8/10. No blocking defect."}]
        self.assertTrue(adherence.VERDICT.search(r[0]["stop_note"]))
        self.assertEqual(quality.review_score(r)[0], 8.0)

    def test_headline_score_beats_later_sub_scores(self):  # F5 follow-up
        r = [{"role": "reviewer", "model": "claude-fable-5-2", "ended_at": ts(1),
              "stop_note": "Engineering verdict: sound, 8/10.\nAcceptance: item D2 rated 7/10."}]
        self.assertEqual(quality.review_score(r)[0], 8.0)

    def test_score_after_a_commit_hash_is_read(self):  # F5 follow-up
        r = [{"role": "reviewer", "model": "claude-fable-5-2", "ended_at": ts(1),
              "stop_note": "**Engineering verdict (78c31749..HEAD): sound, 8/10.** Item D2 rated 7/10."}]
        self.assertEqual(quality.review_score(r)[0], 8.0)

    def test_squashed_note_reads_overall_then_score_field(self):  # F5 round 2
        from evalapp.common import short
        fable = short("```\nROLE: Fable\nREVIEWED COMMIT: c8c6ea996a\nVERDICT: CHANGES\nSCORE: 6.0\n```\nItem D2 7.5/10", 900)
        self.assertNotIn("\n", fable)
        self.assertEqual(quality._score_of(fable), 6.0)
        self.assertEqual(quality._score_of("Engineering verdict: sound, 8/10 ... **Overall: CHANGES, 7/10**"), 7.0)

    def test_scores_from_different_rounds_are_not_mixed(self):  # F5 round 2
        r = [{"role": "reviewer", "model": "gpt-6.3-astra", "ended_at": ts(1), "stop_note": "REVIEWED COMMIT: 4e9ed4da VERDICT: CHANGES — 7.5/10"},
             {"role": "reviewer", "model": "claude-fable-5-2", "ended_at": ts(9), "stop_note": "SHA reviewed: c8c6ea99 Overall: CHANGES, 7/10"}]
        v, src = quality.review_score(r)
        self.assertEqual(v, 7.0)
        self.assertIn("did not score that round", src)
        r[0]["stop_note"] = "REVIEWED COMMIT: c8c6ea99 VERDICT: CHANGES — 5/10"
        self.assertEqual(quality.review_score(r)[0], 5.0)

    def test_group_totals_are_shown_and_unknown_when_missing(self):  # review R4
        from evalapp import server
        base = {"status": "completed", "reached_end": 1, "proven": "partial", "review_ran": 1, "delegated": 1,
                "active_s": 60, "quality": None, "started_at": T0}
        rows = [dict(base, skill="a", tokens_total=100, cost_usd=1.5), dict(base, skill="a", tokens_total=50, cost_usd=None),
                dict(base, skill="b", tokens_total=None, cost_usd=None)]
        g = {x["skill"]: x for x in server.group_stats(rows, "skill")}
        self.assertEqual((g["a"]["total_tokens"], g["a"]["total_cost"]), (150, 1.5))
        self.assertEqual((g["b"]["total_tokens"], g["b"]["total_cost"]), (None, None))
        js = (Path(__file__).resolve().parent.parent / "web" / "app.js").read_text(encoding="utf-8")
        self.assertIn("r.total_tokens", js)
        self.assertIn("r.total_cost", js)

    def test_t3_lead_is_priced_per_model(self):  # review R5
        from evalapp.importers import t3
        u = {"tokens_in": 1_000_000, "tokens_out": 0, "tokens_total": 1_000_000}
        cost, unk = t3.price_per_model({"claude-opus-5-5": dict(u), "claude-sonnet-5-5": dict(u)})
        self.assertAlmostEqual(cost, 4.0 + 2.0)  # each at its own input rate, not both at one model's
        self.assertEqual(unk, [])
        self.assertEqual(t3.price_per_model({"claude-opus-5-5": dict(u), "no-such-model": dict(u)})[1], ["no-such-model"])


    def test_rating_add_override_clear_and_guards(self):  # review R6
        import http.client
        import threading
        from http.server import ThreadingHTTPServer
        from unittest import mock
        from evalapp import config, server
        with tempfile.TemporaryDirectory() as d, mock.patch.object(config, "RATINGS_PATH", Path(d) / "ratings.json"):
            httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
            port = httpd.server_address[1]
            threading.Thread(target=httpd.serve_forever, daemon=True).start()

            def post(body, header=True):
                c = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
                h = {"Host": f"127.0.0.1:{port}", "Content-Type": "application/json"}
                if header:
                    h["X-LoopLab"] = "1"
                c.request("POST", "/api/rating/run%3A1", body=json.dumps(body), headers=h)
                r = c.getresponse()
                r.read()
                c.close()
                return r.status
            try:
                self.assertEqual(post({"score": 8}, header=False), 403)
                self.assertEqual(post({"score": 11}), 400)
                self.assertEqual(post({"score": 8, "note": "ok"}), 200)
                run = server.with_rating({"id": "run:1", "quality_auto": 6.0}, server.load_ratings())
                self.assertEqual((run["quality"], run["quality_source"]), (8.0, "your rating"))
                self.assertEqual(post({"score": None, "note": ""}), 200)
                run = server.with_rating({"id": "run:1", "quality_auto": 6.0}, server.load_ratings())
                self.assertEqual((run["quality"], run["quality_source"]), (6.0, "auto"))
            finally:
                httpd.shutdown()
                httpd.server_close()

    def test_partly_proven_share_is_reported(self):  # review R3
        from evalapp import server
        base = {"status": "completed", "reached_end": 1, "review_ran": 1, "delegated": 1, "active_s": 60,
                "quality": None, "started_at": T0, "tokens_total": 1, "cost_usd": 1.0, "skill": "a"}
        rows = [dict(base, proven="partial"), dict(base, proven="partial"), dict(base, proven="claimed"), dict(base, proven="unknown")]
        g = server.group_stats(rows, "skill")[0]
        self.assertEqual(g["proven_rate"], 0.0)
        self.assertAlmostEqual(g["partly_rate"], 2 / 3)
