from setuptools import setup

setup(
    name="lektor-claude-log",
    version="0.1",
    description="Exposes the project's claude-log.md to templates as parsed entries.",
    py_modules=["lektor_claude_log"],
    entry_points={"lektor.plugins": ["claude-log = lektor_claude_log:ClaudeLogPlugin"]},
)
