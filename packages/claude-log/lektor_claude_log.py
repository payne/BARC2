"""Parse claude-log.md into entries for templates.

Log format (see CLAUDE.md):
    ## <date> — <session label>     session heading
    ### Prompt [— HH:MM]            starts an entry; the prompt follows as a "> " quote
    ### Actions                     everything up to the next "### Prompt" or "## " heading
"""
import os
import re

import mistune
from markupsafe import Markup
from lektor.context import get_ctx
from lektor.pluginsystem import Plugin

DATE_RE = re.compile(r"\d{4}-\d{2}-\d{2}")
TIME_RE = re.compile(r"\b(\d{1,2}:\d{2})\b")


def _md(text):
    return Markup(mistune.markdown(text.strip(), escape=True))


def parse_log(path):
    sessions, entries = [], []
    session = entry = None
    section = None
    with open(path, encoding="utf-8") as f:
        lines = f.read().splitlines()
    for line in lines:
        if line.startswith("## "):
            session = {"heading": line[3:].strip(), "notes": []}
            m = DATE_RE.search(session["heading"])
            session["date"] = m.group(0) if m else ""
            sessions.append(session)
            entry, section = None, None
        elif line.startswith("### ") and line[4:].lower().startswith("prompt"):
            m = TIME_RE.search(line)
            entry = {"session": session or {"heading": "", "date": ""},
                     "time": m.group(1) if m else "", "prompt": [], "actions": []}
            entries.append(entry)
            section = "prompt"
        elif line.startswith("### ") and entry is not None:
            section = "actions"
            if not line[4:].lower().startswith("action"):
                entry["actions"].append("#### " + line[4:])
        elif line.startswith("# "):
            continue
        elif entry is not None:
            if section == "prompt":
                entry["prompt"].append(re.sub(r"^>\s?", "", line))
            else:
                entry["actions"].append(line)
    out = []
    for i, e in enumerate(entries, 1):
        prompt = "\n".join(e["prompt"]).strip()
        actions = "\n".join(e["actions"]).strip()
        out.append({
            "number": i,
            "date": e["session"]["date"],
            "time": e["time"],
            "session": e["session"]["heading"],
            "prompt": prompt,
            "prompt_html": _md(prompt),
            "actions_html": _md(actions),
            "search_text": (e["session"]["heading"] + " " + prompt + " " + actions).lower(),
        })
    out.reverse()
    return out


class ClaudeLogPlugin(Plugin):
    name = "Claude log"
    description = "Provides claude_log() to templates: claude-log.md entries, newest first."

    def on_setup_env(self, **extra):
        path = os.path.join(self.env.root_path, "claude-log.md")

        def claude_log():
            ctx = get_ctx()
            if ctx is not None:
                ctx.record_dependency(path)
            if not os.path.exists(path):
                return []
            return parse_log(path)

        self.env.jinja_env.globals["claude_log"] = claude_log
