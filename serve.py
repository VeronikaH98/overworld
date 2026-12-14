"""Local server for OVERWORLD, with no browser cache (edits show after a reload).
    python serve.py         this computer only
    python serve.py --lan   also phones on the same Wi-Fi (prints the address to open)"""
import http.server
import os
import socket
import sys
import webbrowser

PORT = 8090
LAN = "--lan" in sys.argv


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def lan_address():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))   # no data is sent; this only picks the Wi-Fi address
        return s.getsockname()[0]
    except OSError:
        return None
    finally:
        s.close()


if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    url = "http://localhost:%d/" % PORT
    with http.server.ThreadingHTTPServer(("0.0.0.0" if LAN else "127.0.0.1", PORT), Handler) as server:
        print("OVERWORLD is running at " + url)
        if LAN:
            ip = lan_address()
            print("On a phone on the same Wi-Fi open: http://%s:%d/" % (ip or "<this computer's IP>", PORT))
        print("Keep this window open. Press Ctrl+C to stop.")
        webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
