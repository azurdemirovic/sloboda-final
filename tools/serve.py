"""Local server for the site, with caching off so every reload shows the
latest files. Serves the project root.

    python tools/serve.py              -> this computer only
    python tools/serve.py --lan        -> also phones on the same Wi-Fi
    python tools/serve.py 8000 --lan   -> another port

Use --lan only on your own network (home, studio), not on public Wi-Fi:
anyone on the same network can then open the site.
"""
import functools
import http.server
import os
import socket
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
args = sys.argv[1:]
LAN = "--lan" in args
ports = [a for a in args if a.isdigit()]
PORT = int(ports[0]) if ports else 5190


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def lan_ip():
    # Asks the OS which interface would reach the internet; nothing is sent.
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        return s.getsockname()[0]
    except OSError:
        return None
    finally:
        s.close()


if __name__ == "__main__":
    handler = functools.partial(NoCacheHandler, directory=ROOT)
    host = "0.0.0.0" if LAN else "127.0.0.1"
    server = http.server.ThreadingHTTPServer((host, PORT), handler)
    print(f"Serving {ROOT}")
    print(f"  this computer: http://localhost:{PORT}/kokteli/")
    if LAN:
        ip = lan_ip()
        print(f"  phone (same Wi-Fi): http://{ip or '<this-PC-IP>'}:{PORT}/kokteli/")
    sys.stdout.flush()
    server.serve_forever()
