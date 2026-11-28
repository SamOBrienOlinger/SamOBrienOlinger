#!/usr/bin/env python3
"""Serve the repository for local review and the managed preview daemon."""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class PreviewHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        # A reviewed edit should be visible without relying on a cached response.
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=4173)
    parser.add_argument("--strictPort", action="store_true",
                        help="Accepted for preview CLI compatibility; ports are always strict.")
    args = parser.parse_args()
    if not 1 <= args.port <= 65535:
        parser.error("--port must be between 1 and 65535")
    directory = Path(__file__).resolve().parent.parent
    handler = partial(PreviewHandler, directory=str(directory))
    # Binding fails rather than silently selecting a different port.
    with ThreadingHTTPServer((args.host, args.port), handler) as server:
        print(f"Portfolio preview: http://{args.host}:{args.port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
