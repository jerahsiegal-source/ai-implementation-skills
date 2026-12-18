"""Share mode (`looplab.py --share`): phone/tablet access on the local network is key-protected and local-only."""
import http.client
import threading
import tempfile
import unittest
from http.server import ThreadingHTTPServer

from evalapp import config, server


def request(port, method, path, host, headers=None, body=None):
    c = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    h = {"Host": host, **(headers or {})}
    c.request(method, path, body=body, headers=h)
    r = c.getresponse()
    out = (r.status, dict(r.getheaders()), r.read())
    c.close()
    return out


class ShareMode(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self._old = (config.SHARE_KEY, config.DATA_DIR, config.RATINGS_PATH)
        config.SHARE_KEY = "k3y"
        config.DATA_DIR = __import__("pathlib").Path(self.tmp.name)
        config.RATINGS_PATH = config.DATA_DIR / "ratings.json"
        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        self.port = self.httpd.server_address[1]
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()

    def tearDown(self):
        self.httpd.shutdown()
        self.httpd.server_close()
        config.SHARE_KEY, config.DATA_DIR, config.RATINGS_PATH = self._old
        self.tmp.cleanup()

    def test_loopback_needs_no_key(self):
        status, _, body = request(self.port, "GET", "/", f"127.0.0.1:{self.port}")
        self.assertEqual(status, 200)
        self.assertIn(b"viewport", body)

    def test_phone_without_key_is_refused(self):
        status, _, _ = request(self.port, "GET", "/", f"192.168.1.20:{self.port}")
        self.assertEqual(status, 401)
        status, _, _ = request(self.port, "POST", "/api/refresh", f"192.168.1.20:{self.port}", {"X-LoopLab": "1"}, b"{}")
        self.assertEqual(status, 401)

    def test_key_link_sets_cookie_then_page_loads(self):
        host = f"192.168.1.20:{self.port}"
        status, headers, _ = request(self.port, "GET", "/?key=k3y", host)
        self.assertEqual(status, 302)
        self.assertEqual(headers["Location"], "/")
        cookie = headers["Set-Cookie"].split(";")[0]
        status, _, _ = request(self.port, "GET", "/", host, {"Cookie": cookie})
        self.assertEqual(status, 200)

    def test_wrong_key_is_refused(self):
        status, _, _ = request(self.port, "GET", "/?key=nope", f"192.168.1.20:{self.port}")
        self.assertEqual(status, 401)

    def test_public_hostnames_are_never_answered(self):
        for host in (f"evil.example.com:{self.port}", f"8.8.8.8:{self.port}", f"192.168.1.20:{self.port + 1}"):
            status, _, _ = request(self.port, "GET", "/?key=k3y", host)
            self.assertEqual(status, 403, host)

    def test_private_ranges(self):
        ok = server._is_local_network_host
        for h in ("192.168.0.5", "10.1.2.3", "172.16.4.4", "my-pc.local"):
            self.assertTrue(ok(f"{h}:8765", 8765), h)
        for h in ("8.8.8.8", "example.com", "172.32.0.1"):
            self.assertFalse(ok(f"{h}:8765", 8765), h)


class ShareOff(unittest.TestCase):
    def test_default_is_loopback_only(self):
        self.assertIsNone(config.SHARE_KEY)
        handler = server.Handler.__new__(server.Handler)
        handler.headers = {"Host": "192.168.1.20:8765"}
        handler.server = type("S", (), {"server_address": ("127.0.0.1", 8765)})()
        self.assertFalse(handler._host_ok())


if __name__ == "__main__":
    unittest.main()
