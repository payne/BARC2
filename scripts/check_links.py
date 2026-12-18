#!/usr/bin/env python3
"""Find dead links on a website (default: the BARC2 site on GitHub Pages).

Crawls every HTML page under the start URL, collects links from <a href>, <link href>,
<img/script/source/iframe src>, srcset and CSS url(...), then checks each one:

  * internal pages/files: must return 2xx; #fragments must match an id/name on the page
  * external links: HEAD, falling back to GET; 401/403/429 are "blocked" warnings, not errors

Standard library only. Exit code 1 if any dead link is found.

Usage:
    python3 scripts/check_links.py                      # check https://payne.github.io/BARC2/
    python3 scripts/check_links.py http://localhost:5000/
    python3 scripts/check_links.py --no-external -v
"""
from __future__ import annotations

import argparse
import re
import ssl
import sys
import urllib.error
import urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from urllib.parse import quote, urldefrag, urljoin, urlparse

DEFAULT_URL = "https://payne.github.io/BARC2/"
USER_AGENT = "Mozilla/5.0 (compatible; link-checker/1.0)"
SKIP_SCHEMES = ("mailto:", "tel:", "javascript:", "data:", "sms:", "geo:")
BLOCKED_CODES = {401, 403, 429, 999}  # sites that refuse robots; not proof the link is dead
CSS_URL_RE = re.compile(r"""url\(\s*['"]?([^'")]+)['"]?\s*\)""")


class PageParser(HTMLParser):
    """Collects outgoing links and the anchor targets (id/name) a page defines."""

    LINK_ATTRS = {
        "a": ("href",), "area": ("href",), "link": ("href",),
        "img": ("src", "srcset"), "script": ("src",), "iframe": ("src",),
        "source": ("src", "srcset"), "video": ("src", "poster"), "audio": ("src",),
        "embed": ("src",), "object": ("data",),
    }

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.links: list[str] = []
        self.anchors: set[str] = set()
        self.base: str | None = None
        self._in_style = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        for key in ("id", "name") if tag in ("a", "map") else ("id",):
            if a.get(key):
                self.anchors.add(a[key])
        if tag == "base" and a.get("href"):
            self.base = a["href"]
        if tag == "link" and (a.get("rel") or "").lower() in ("preconnect", "dns-prefetch"):
            return
        for attr in self.LINK_ATTRS.get(tag, ()):
            val = (a.get(attr) or "").strip()
            if not val:
                continue
            if attr == "srcset":
                self.links += [p.strip().split()[0] for p in val.split(",") if p.strip()]
            else:
                self.links.append(val)
        if a.get("style"):
            self.links += CSS_URL_RE.findall(a["style"])
        self._in_style = tag == "style"

    def handle_endtag(self, tag):
        if tag == "style":
            self._in_style = False

    def handle_data(self, data):
        if self._in_style:
            self.links += CSS_URL_RE.findall(data)


class Checker:
    def __init__(self, start: str, timeout: float, workers: int, external: bool, verbose: bool):
        self.start = start if start.endswith("/") or urlparse(start).path.rsplit("/", 1)[-1].count(".") else start + "/"
        self.prefix = urljoin(self.start, ".")  # crawl only below the start folder
        self.timeout = timeout
        self.workers = workers
        self.external = external
        self.verbose = verbose
        self.ctx = ssl.create_default_context()
        self.sources: dict[str, set[str]] = defaultdict(set)  # url (with fragment) -> pages linking to it
        self.status: dict[str, tuple[int | None, str]] = {}  # url (no fragment) -> (code, note)
        self.anchors: dict[str, set[str]] = {}  # page url -> ids defined on it

    # -- HTTP ------------------------------------------------------------------
    def fetch(self, url: str, method: str = "GET", want_body: bool = False):
        url = quote(url, safe=":/?#[]@!$&'()*+,;=%~")  # encode spaces etc., as browsers do
        req = urllib.request.Request(url, method=method, headers={
            "User-Agent": USER_AGENT, "Accept": "text/html,*/*;q=0.8"})
        try:
            with urllib.request.urlopen(req, timeout=self.timeout, context=self.ctx) as r:
                ctype = r.headers.get("Content-Type", "")
                body = r.read() if want_body else b""
                return r.status, ctype, body, r.geturl()
        except urllib.error.HTTPError as e:
            return e.code, e.headers.get("Content-Type", "") if e.headers else "", b"", url
        except Exception as e:  # DNS, TLS, timeout, connection refused...
            return None, f"{type(e).__name__}: {getattr(e, 'reason', e)}", b"", url

    def check_external(self, url: str) -> tuple[int | None, str]:
        code, note, _, _ = self.fetch(url, "HEAD")
        if code is None or code >= 400:  # many servers mishandle HEAD
            code, note, _, _ = self.fetch(url, "GET")
        return code, (note if code is None else "")

    # -- crawl -----------------------------------------------------------------
    def is_internal(self, url: str) -> bool:
        return url.startswith(self.prefix)

    def crawl_page(self, url: str) -> list[str]:
        """Fetch an internal URL; if it's HTML or CSS, return the links it contains."""
        code, ctype, body, final = self.fetch(url, want_body=True)
        self.status[url] = (code, ctype if code is None else "")
        if code is None or code >= 400:
            return []
        text = body.decode("utf-8", "replace")
        if "text/css" in ctype or url.endswith(".css"):
            return [urljoin(final, u) for u in CSS_URL_RE.findall(text)]
        if "html" not in ctype:
            return []
        p = PageParser()
        p.feed(text)
        self.anchors[url] = p.anchors
        base = urljoin(final, p.base) if p.base else final
        return [urljoin(base, link) for link in p.links if not link.lower().startswith(SKIP_SCHEMES)]

    def run(self) -> int:
        todo, seen = [self.start], {self.start}
        with ThreadPoolExecutor(self.workers) as pool:
            while todo:
                batch, todo = todo, []
                for page, links in zip(batch, pool.map(self.crawl_page, batch)):
                    if self.verbose:
                        print(f"  crawled {page}", file=sys.stderr)
                    for link in links:
                        if urlparse(link).scheme not in ("http", "https"):
                            continue
                        self.sources[link].add(page)
                        bare = urldefrag(link)[0]
                        if self.is_internal(bare) and bare not in seen:
                            seen.add(bare)
                            todo.append(bare)

            external = sorted({urldefrag(u)[0] for u in self.sources} - set(self.status))
            if self.external and external:
                print(f"Checking {len(external)} external links...", file=sys.stderr)
                for url, result in zip(external, pool.map(self.check_external, external)):
                    self.status[url] = result
                    if self.verbose:
                        print(f"  {result[0] or 'ERR'} {url}", file=sys.stderr)
        return self.report(len(seen), len(external))

    # -- report ----------------------------------------------------------------
    def report(self, n_internal: int, n_external: int) -> int:
        dead, blocked, bad_anchor = [], [], []
        for link, pages in sorted(self.sources.items()):
            bare, frag = urldefrag(link)
            if bare not in self.status:
                continue  # external checks disabled
            code, note = self.status[bare]
            if code is None or code >= 400:
                (blocked if code in BLOCKED_CODES else dead).append((link, code, note, pages))
            elif frag and bare in self.anchors and frag not in self.anchors[bare]:
                bad_anchor.append((link, pages))
        # report each dead target once, even if linked with several fragments
        def collapse(rows):
            out: dict[str, tuple] = {}
            for link, code, note, pages in rows:
                bare = urldefrag(link)[0]
                prev = out.get(bare)
                out[bare] = (code, note, (prev[2] if prev else set()) | pages)
            return out
        dead_c, blocked_c = collapse(dead), collapse(blocked)

        print(f"\nChecked {n_internal} internal and {n_external if self.external else 0} external URLs "
              f"from {self.start}\n")
        for title, rows in (("DEAD LINKS", dead_c), ("BLOCKED (site refused the checker; verify by hand)", blocked_c)):
            if rows:
                print(f"== {title}: {len(rows)}")
                for url, (code, note, pages) in rows.items():
                    print(f"  [{code or 'ERR'}] {url}" + (f"  ({note})" if note else ""))
                    for p in sorted(pages):
                        print(f"        on {p}")
                print()
        if bad_anchor:
            print(f"== MISSING #ANCHORS: {len(bad_anchor)}")
            for link, pages in bad_anchor:
                print(f"  {link}")
                for p in sorted(pages):
                    print(f"        on {p}")
            print()
        if not (dead_c or bad_anchor):
            print("No dead links found.")
        return 1 if dead_c or bad_anchor else 0


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("url", nargs="?", default=DEFAULT_URL, help=f"start URL (default {DEFAULT_URL})")
    ap.add_argument("--no-external", action="store_true", help="only check links within the site")
    ap.add_argument("--timeout", type=float, default=15, help="seconds per request (default 15)")
    ap.add_argument("--workers", type=int, default=16, help="parallel requests (default 16)")
    ap.add_argument("-v", "--verbose", action="store_true", help="print progress to stderr")
    args = ap.parse_args()
    return Checker(args.url, args.timeout, args.workers, not args.no_external, args.verbose).run()


if __name__ == "__main__":
    sys.exit(main())
