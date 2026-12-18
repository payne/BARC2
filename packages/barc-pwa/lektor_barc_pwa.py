"""BARC2 PWA support.

* build_info() template global: short git hash, commit URL and the last-update
  time in Central time (America/Chicago, same as Bellevue, NE).
* After every build (after prune):
  - copies each databag to data/<name>.json (plus data/build.json), so the
    service worker caches the club's JSON data in the browser;
  - writes sw.js with a precache list of the site and a version derived from
    the content, so any change to the site produces a new service worker
    (which triggers the "site updated" prompt in pwa.js).
"""
import datetime
import hashlib
import json
import os
import subprocess
from zoneinfo import ZoneInfo

from lektor.pluginsystem import Plugin

CENTRAL = ZoneInfo("America/Chicago")
# Not precached (large; cached on first view instead).
SKIP_EXT = (".pdf",)


def _git(root, *args):
    try:
        return subprocess.run(["git", *args], cwd=root, capture_output=True, text=True,
                              check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return ""


class BarcPwaPlugin(Plugin):
    name = "BARC PWA"
    description = "Build stamp, JSON data and service worker for BARC2."

    def on_setup_env(self, **extra):
        self._info = None
        self.env.jinja_env.globals["build_info"] = self.build_info

    def build_info(self):
        if self._info is None:
            root = self.env.root_path
            full = _git(root, "rev-parse", "HEAD") or os.environ.get("GITHUB_SHA", "")
            stamp = _git(root, "log", "-1", "--format=%ct")
            when = (datetime.datetime.fromtimestamp(int(stamp), CENTRAL) if stamp
                    else datetime.datetime.now(CENTRAL))
            dirty = bool(_git(root, "status", "--porcelain"))
            self._info = {
                "hash": full[:7],
                "full_hash": full,
                "dirty": dirty,
                "iso": when.isoformat(timespec="seconds"),
                "display": when.strftime("%B %-d, %Y, %-I:%M %p %Z"),
            }
        return self._info

    def on_before_build_all(self, builder, **extra):
        self._info = None  # re-read git on every build (lektor server runs for a long time)

    def on_after_prune(self, builder, **extra):
        # Runs after prune: Lektor prunes files it did not build, so these must be written last.
        self._generate(builder)

    def _generate(self, builder):
        out = builder.destination_path
        # 1. JSON data
        data_dir = os.path.join(out, "data")
        os.makedirs(data_dir, exist_ok=True)
        bag_dir = os.path.join(self.env.root_path, "databags")
        names = []
        for fn in sorted(os.listdir(bag_dir)):
            if fn.endswith(".json"):
                with open(os.path.join(bag_dir, fn), encoding="utf-8") as f:
                    content = f.read()
                self._write(os.path.join(data_dir, fn), content)
                names.append(fn[:-5])
        info = dict(self.build_info(), databags=names)
        self._write(os.path.join(data_dir, "build.json"), json.dumps(info, indent=2) + "\n")

        # 2. Service worker
        files, digest = [], hashlib.sha256()
        for dirpath, dirnames, filenames in os.walk(out):
            dirnames[:] = sorted(d for d in dirnames if not d.startswith("."))
            for fn in sorted(filenames):
                if fn.startswith(".") or fn == "sw.js" or fn.lower().endswith(SKIP_EXT):
                    continue
                path = os.path.join(dirpath, fn)
                rel = os.path.relpath(path, out).replace(os.sep, "/")
                with open(path, "rb") as f:
                    digest.update(rel.encode() + b"\0" + f.read())
                if rel == "index.html":
                    rel = "./"
                elif rel.endswith("/index.html"):
                    rel = rel[: -len("index.html")]
                files.append(rel)
        with open(os.path.join(self.env.root_path, "packages", "barc-pwa", "sw.template.js"), encoding="utf-8") as f:
            template = f.read()
        sw = (template.replace("__VERSION__", digest.hexdigest()[:12])
                      .replace("__BUILD__", json.dumps(info["hash"]))
                      .replace("__PRECACHE__", json.dumps(files, indent=0)))
        self._write(os.path.join(out, "sw.js"), sw)

    @staticmethod
    def _write(path, content):
        try:
            with open(path, encoding="utf-8") as f:
                if f.read() == content:
                    return  # unchanged: don't touch mtime
        except OSError:
            pass
        with open(path, "w", encoding="utf-8") as f:
            f.write(content)
