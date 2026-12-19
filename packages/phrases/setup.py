from setuptools import setup

setup(
    name="lektor-phrases",
    version="0.1",
    description="Fills [[key]] placeholders from databags/phrases.json.",
    py_modules=["lektor_phrases"],
    entry_points={"lektor.plugins": ["phrases = lektor_phrases:PhrasesPlugin"]},
)
