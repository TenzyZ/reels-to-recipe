import json, os, sys, urllib.parse
from http.server import BaseHTTPRequestHandler

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from server import lookup


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        query = urllib.parse.urlparse(self.path).query
        url = (urllib.parse.parse_qs(query).get("url") or [""])[0][:500]
        try:
            code, obj = lookup(url)
        except Exception as e:
            sys.stderr.write(f"lookup failed: {e}\n")
            code, obj = 502, {"error": "Oriane lookup failed. Try again in a moment."}
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
