"""Shared phrases: write a sentence once in databags/phrases.json, use it anywhere.

* In contents.lr prose and in databag text, write [[key]]; the template renders the
  field through the `phrases` filter, e.g. {{ this.body|phrases }} or {{ s.text|phrases }}.
* In templates, use phrase('key') directly.

An unknown key is left in the page as [[key]] (and reported on the console) so typos show.
"""
import re

from markupsafe import Markup, escape
from lektor.context import get_ctx
from lektor.pluginsystem import Plugin

TOKEN_RE = re.compile(r"\[\[([A-Za-z0-9_-]+)\]\]")


class PhrasesPlugin(Plugin):
    name = "Phrases"
    description = "Shared phrases from databags/phrases.json."

    def on_setup_env(self, **extra):
        self.env.jinja_env.filters["phrases"] = self.fill
        self.env.jinja_env.globals["phrase"] = self.phrase

    def _bag(self):
        ctx = get_ctx()
        bag = ctx.pad.databags.lookup("phrases") if ctx else None
        return bag or {}

    def phrase(self, key):
        bag = self._bag()
        if key not in bag:
            print(f"phrases: unknown phrase [[{key}]]")
            return f"[[{key}]]"
        return bag[key]

    def fill(self, value):
        if value is None:
            return value
        bag = self._bag()
        is_markup = hasattr(value, "__html__")
        text = str(value.__html__() if is_markup else value)

        def sub(m):
            key = m.group(1)
            if key not in bag:
                print(f"phrases: unknown phrase [[{key}]]")
                return m.group(0)
            return str(escape(bag[key])) if is_markup else bag[key]

        out = TOKEN_RE.sub(sub, text)
        return Markup(out) if is_markup else out
