"""Local dashboard server: JSON API + static page.

Binds to 127.0.0.1 only by default. `--share` (see looplab.py) also opens it to your own network
so a phone or tablet can use it; that mode needs an access key and only answers local-network hosts.
"""
import hmac
import ipaddress
import json
import secrets
import socket
import statistics
import threading
import time
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

from . import config, db, ingest, pricing

WEB = config.APP_DIR / "web"
LOCK = threading.Lock()
STATE = {"importing": False, "last_error": None}
LIST_COLS = ("id, kind, platform, project, title, skill, skill_version, lead_model, lead_provider, started_at, ended_at, "
             "duration_s, status, outcome, tokens_in, tokens_out, tokens_cache_read, tokens_cache_write, tokens_total, "
             "cost_usd, cost_note, delegated, review_ran, review_models, reached_end, stop_step, proven, quality_auto, group_key")


# ---------- ratings (yours; kept outside the rebuilt tables) ----------
def load_ratings():
    try:
        return json.loads(config.RATINGS_PATH.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def save_rating(run_id, score, note):
    with LOCK:
        r = load_ratings()
        if score is None and not note:
            r.pop(run_id, None)
        else:
            r[run_id] = {"score": score, "note": note, "at": time.strftime("%Y-%m-%dT%H:%M:%S")}
        config.RATINGS_PATH.parent.mkdir(parents=True, exist_ok=True)
        tmp = config.RATINGS_PATH.with_suffix(".tmp")
        tmp.write_text(json.dumps(r, indent=1), encoding="utf-8")
        tmp.replace(config.RATINGS_PATH)
    return r.get(run_id)


def with_rating(d, ratings):
    rt = ratings.get(d["id"])
    d["rating"] = rt
    d["quality"] = rt["score"] if rt and rt.get("score") is not None else d.get("quality_auto")
    d["quality_source"] = "your rating" if rt and rt.get("score") is not None else ("auto" if d.get("quality_auto") is not None else None)
    d["active_s"] = active_seconds(d)
    return d


def active_seconds(d):
    tl = (d.get("details") or {}).get("timeline") if isinstance(d.get("details"), dict) else None
    if tl:
        return sum(s["seconds"] for s in tl if s["phase"] != "waiting")
    return d.get("duration_s")


# ---------- queries ----------
def list_runs(con, qs):
    where, args = [], []
    for key in ("kind", "platform", "skill", "lead_model", "status", "proven"):
        v = qs.get(key, [None])[0]
        if v:
            where.append(f"{key} = ?")
            args.append(v)
    q = qs.get("q", [None])[0]
    if q:
        where.append("(title LIKE ? OR task LIKE ? OR project LIKE ? OR skill LIKE ?)")
        args += [f"%{q}%"] * 4
    if qs.get("stopped", [None])[0]:
        where.append("reached_end = 0")
    sql = f"SELECT {LIST_COLS}, details FROM runs" + (" WHERE " + " AND ".join(where) if where else "")
    sql += " ORDER BY COALESCE(started_at,'') DESC LIMIT ?"
    try:
        limit = max(1, int(qs.get("limit", ["500"])[0]))
    except ValueError:
        limit = 500
    args.append(limit)
    ratings = load_ratings()
    out = []
    for r in con.execute(sql, args):
        d = db.row_to_dict(r)
        d = with_rating(d, ratings)
        det = d.pop("details", None) or {}
        d["timeline"] = det.get("timeline")
        out.append(d)
    return out


def get_run(con, run_id):
    r = con.execute("SELECT * FROM runs WHERE id=?", (run_id,)).fetchone()
    if not r:
        return None
    d = with_rating(db.row_to_dict(r), load_ratings())
    if isinstance(d.get("skill_rule"), str):
        try:
            d["skill_rule"] = json.loads(d["skill_rule"])
        except ValueError:
            pass
    d["agents"] = [db.row_to_dict(a) for a in con.execute("SELECT * FROM agents WHERE run_id=? ORDER BY CASE WHEN agent_id='lead' THEN 0 ELSE 1 END, started_at", (run_id,))]
    d["plan_shares"] = pricing.subscription_shares((d.get("details") or {}).get("per_model"))
    d["siblings"] = [dict(x) for x in con.execute(
        "SELECT id, title, skill, lead_model, outcome FROM runs WHERE group_key=? AND id<>? AND group_key IS NOT NULL LIMIT 20",
        (d.get("group_key"), run_id))]
    return d


def _median(xs):
    xs = [x for x in xs if x is not None]
    return statistics.median(xs) if xs else None


def _total(xs):
    xs = [x for x in xs if x is not None]
    return sum(xs) if xs else None


def _rate(xs):
    xs = [x for x in xs if x is not None]
    return (sum(1 for x in xs if x) / len(xs)) if xs else None


def group_stats(rows, key):
    groups = {}
    for d in rows:
        groups.setdefault(d.get(key) or "unknown", []).append(d)
    out = []
    for k, rs in groups.items():
        out.append({
            key: k, "runs": len(rs),
            "in_progress": sum(1 for r in rs if r["status"] == "in_progress"),
            "reached_end_rate": _rate([r["reached_end"] for r in rs]),
            "stopped_early": sum(1 for r in rs if r["reached_end"] == 0),
            "proven_rate": _rate([r["proven"] == "proven" if r["proven"] not in (None, "unknown") else None for r in rs]),
            "partly_rate": _rate([r["proven"] == "partial" if r["proven"] not in (None, "unknown") else None for r in rs]),
            "review_rate": _rate([r["review_ran"] for r in rs]),
            "delegation_rate": _rate([r["delegated"] for r in rs]),
            "median_tokens": _median([r["tokens_total"] for r in rs]),
            "median_cost": _median([r["cost_usd"] for r in rs]),
            "total_tokens": _total([r["tokens_total"] for r in rs]),
            "total_cost": _total([r["cost_usd"] for r in rs]),
            "unpriced": sum(1 for r in rs if r["cost_usd"] is None and r["tokens_total"]),
            "median_active_s": _median([r["active_s"] for r in rs]),
            "avg_quality": (statistics.mean([r["quality"] for r in rs if r["quality"] is not None]) if any(r["quality"] is not None for r in rs) else None),
            "rated": sum(1 for r in rs if r["quality"] is not None),
            "last": max((r["started_at"] or "") for r in rs),
        })
    return sorted(out, key=lambda x: (-x["runs"], str(x[key])))


def overview(con):
    sessions = list_runs(con, {"kind": ["session"], "limit": ["100000"]})
    evals_ = list_runs(con, {"kind": ["eval"], "limit": ["100000"]})
    meta = con.execute("SELECT value FROM meta WHERE key='last_import'").fetchone()
    by_model = group_stats(sessions, "lead_model")
    by_skill = group_stats(sessions, "skill")
    by_platform = group_stats(sessions, "platform")
    # model x skill (which lead works for which workflow)
    pairs = {}
    for r in sessions:
        pairs.setdefault((r["skill"], r["lead_model"]), []).append(r)
    matrix = [dict(group_stats(v, "skill")[0], lead_model=k[1]) for k, v in pairs.items()]
    return {
        "last_import": json.loads(meta[0]) if meta else None,
        "importing": STATE["importing"],
        "totals": {
            "sessions": len(sessions), "evals": len(evals_),
            "eval_items": con.execute("SELECT COUNT(*) FROM eval_items").fetchone()[0],
            "tokens": sum(r["tokens_total"] or 0 for r in sessions),
            "cost": sum(r["cost_usd"] or 0 for r in sessions),
            "unpriced": sum(1 for r in sessions if r["cost_usd"] is None and r["tokens_total"]),
            "active_s": sum(r["active_s"] or 0 for r in sessions),
        },
        "in_progress": [r for r in sessions if r["status"] == "in_progress"],
        "stopped_early": [r for r in sessions if r["reached_end"] == 0][:12],
        "recent": sessions[:40],
        "by_skill": by_skill, "by_model": by_model, "by_platform": by_platform, "skill_model": matrix,
    }


def skill_view(con, name):
    rows = list_runs(con, {"skill": [name], "limit": ["100000"]})
    return {"skill": name, "versions": group_stats(rows, "skill_version"), "models": group_stats(rows, "lead_model"), "runs": rows}


def evals_view(con):
    items = [dict(r) for r in con.execute("SELECT * FROM eval_items ORDER BY name")]
    runs = list_runs(con, {"kind": ["eval"], "limit": ["100000"]})
    return {"items": items, "runs": runs}


IMPORT_LOCK = threading.Lock()


def do_import(full=False):
    if not IMPORT_LOCK.acquire(blocking=False):
        return False
    STATE["importing"] = True
    try:
        con = db.connect()
        ingest.run_import(con, full=full, log=lambda m: print(m, flush=True))
        con.close()
        STATE["last_error"] = None
    except Exception:
        STATE["last_error"] = traceback.format_exc()[-1500:]
        print(STATE["last_error"], flush=True)
    finally:
        STATE["importing"] = False
        IMPORT_LOCK.release()
    return True


def watcher(interval):
    while True:
        time.sleep(interval)
        do_import()


# ---------- HTTP ----------
class Handler(BaseHTTPRequestHandler):
    server_version = "LoopLab/1"

    def log_message(self, fmt, *args):
        pass

    def _send(self, code, body, ctype="application/json; charset=utf-8"):
        data = body if isinstance(body, bytes) else json.dumps(body, default=str).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(data)

    def _host_ok(self):
        """Only answer requests addressed to this machine (blocks DNS-rebinding pages from reading run data).

        In share mode, also answer private-network names and addresses (192.168.x.x, 10.x.x.x, 172.16-31.x.x,
        *.local, this machine's own name), never a public hostname.
        """
        port = self.server.server_address[1]
        host = (self.headers.get("Host") or "").lower()
        if host in {f"127.0.0.1:{port}", f"localhost:{port}"}:
            return True
        return bool(config.SHARE_KEY) and _is_local_network_host(host, port)

    def _auth_ok(self):
        """Loopback needs nothing. Share mode needs the access key, as a cookie set by the first ?key= visit."""
        if not config.SHARE_KEY:
            return True
        host = (self.headers.get("Host") or "").lower()
        port = self.server.server_address[1]
        if host in {f"127.0.0.1:{port}", f"localhost:{port}"}:
            return True
        for part in (self.headers.get("Cookie") or "").split(";"):
            k, _, v = part.strip().partition("=")
            if k == "looplab_key" and hmac.compare_digest(v, config.SHARE_KEY):
                return True
        return False

    def do_GET(self):
        if not self._host_ok():
            return self._send(403, {"error": "wrong host"})
        u = urlparse(self.path)
        qs = parse_qs(u.query)
        path = u.path
        if config.SHARE_KEY and "key" in qs and hmac.compare_digest(qs["key"][0], config.SHARE_KEY):
            # First visit from a phone: keep the key in a cookie and drop it from the address bar.
            self.send_response(302)
            self.send_header("Location", path or "/")
            self.send_header("Set-Cookie", f"looplab_key={config.SHARE_KEY}; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        if not self._auth_ok():
            return self._send(401, b"LoopLab is shared. Open the link printed in the terminal on the computer running it (it ends in ?key=...).", "text/plain; charset=utf-8")
        try:
            if path.startswith("/api/"):
                con = db.connect()
                try:
                    if path == "/api/overview":
                        return self._send(200, overview(con))
                    if path == "/api/runs":
                        return self._send(200, list_runs(con, qs))
                    if path.startswith("/api/run/"):
                        d = get_run(con, unquote(path[len("/api/run/"):]))
                        return self._send(200 if d else 404, d or {"error": "not found"})
                    if path == "/api/compare":
                        ids = [i for i in (qs.get("ids", [""])[0]).split(",") if i]
                        return self._send(200, [x for x in (get_run(con, unquote(i)) for i in ids[:6]) if x])
                    if path.startswith("/api/skill/"):
                        return self._send(200, skill_view(con, unquote(path[len("/api/skill/"):])))
                    if path == "/api/evals":
                        return self._send(200, evals_view(con))
                    if path == "/api/status":
                        return self._send(200, {"importing": STATE["importing"], "error": STATE["last_error"]})
                    return self._send(404, {"error": "unknown endpoint"})
                finally:
                    con.close()
            # static
            rel = "index.html" if path in ("/", "") else path.lstrip("/")
            f = (WEB / rel).resolve()
            if WEB.resolve() not in f.parents and f != WEB.resolve() or not f.is_file():
                return self._send(404, b"not found", "text/plain")
            ctype = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
                     ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml"}.get(f.suffix, "application/octet-stream")
            return self._send(200, f.read_bytes(), ctype)
        except Exception:
            return self._send(500, {"error": traceback.format_exc()[-1200:]})

    def do_POST(self):
        if not self._host_ok():
            return self._send(403, {"error": "wrong host"})
        if not self._auth_ok():
            return self._send(401, {"error": "access key needed"})
        u = urlparse(self.path)
        n = int(self.headers.get("Content-Length") or 0)
        try:
            body = json.loads(self.rfile.read(n) or b"{}") if n else {}
        except ValueError:
            return self._send(400, {"error": "bad json"})
        # Only same-origin pages may write (the page sends this header; other sites can't without CORS).
        if self.headers.get("X-LoopLab") != "1":
            return self._send(403, {"error": "forbidden"})
        if u.path.startswith("/api/rating/"):
            run_id = unquote(u.path[len("/api/rating/"):])
            score = body.get("score")
            if score is not None:
                try:
                    score = float(score)
                except (TypeError, ValueError):
                    return self._send(400, {"error": "score must be a number 0-10"})
                if not 0 <= score <= 10:
                    return self._send(400, {"error": "score must be 0-10"})
            note = str(body.get("note") or "")[:2000]
            return self._send(200, {"rating": save_rating(run_id, score, note)})
        if u.path == "/api/refresh":
            started = threading.Thread(target=do_import, kwargs={"full": bool(body.get("full"))}, daemon=True)
            started.start()
            return self._send(202, {"started": True})
        return self._send(404, {"error": "unknown endpoint"})


def _is_local_network_host(host, port):
    """True for a Host header that names this machine on a private network: 10.x, 172.16-31.x, 192.168.x, 169.254.x, *.local or our own name."""
    name, _, p = host.rpartition(":")
    if not name or p != str(port):
        return False
    name = name.strip("[]")
    if name.endswith(".local") or name == socket.gethostname().lower():
        return True
    try:
        ip = ipaddress.ip_address(name)
    except ValueError:
        return False
    return ip.is_private and not ip.is_loopback or ip.is_link_local


def lan_addresses():
    """This computer's private-network addresses, so the terminal can print a link to open on a phone."""
    found = []
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if ipaddress.ip_address(ip).is_private and not ip.startswith("127.") and ip not in found:
                found.append(ip)
    except OSError:
        pass
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))  # no packet is sent; this only picks the outgoing interface
        ip = s.getsockname()[0]
        s.close()
        if ip not in found and ipaddress.ip_address(ip).is_private:
            found.insert(0, ip)
    except OSError:
        pass
    return found


def serve(port=None, interval=60, initial_import=True, share=False):
    port = port or config.PORT
    if share and not config.SHARE_KEY:
        config.SHARE_KEY = secrets.token_urlsafe(12)
    if initial_import:
        do_import()
    threading.Thread(target=watcher, args=(interval,), daemon=True).start()
    httpd = ThreadingHTTPServer(("0.0.0.0" if share else "127.0.0.1", port), Handler)
    print(f"LoopLab running at http://127.0.0.1:{port}  (Ctrl+C to stop)", flush=True)
    if share:
        print("Shared on your local network. Open one of these on your phone, tablet or another computer on the same Wi-Fi:", flush=True)
        for ip in lan_addresses() or ["<this-computer-ip>"]:
            print(f"  http://{ip}:{port}/?key={config.SHARE_KEY}", flush=True)
        print("Anyone with that link can read your run data. Stop sharing by restarting without --share. "
              "If another device can't connect, allow Python through the firewall for private networks.", flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
