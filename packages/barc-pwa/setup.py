from setuptools import setup

setup(
    name="lektor-barc-pwa",
    version="0.1",
    description="Build stamp (git hash + Central time), JSON data files and a service worker for the BARC2 PWA.",
    py_modules=["lektor_barc_pwa"],
    entry_points={"lektor.plugins": ["barc-pwa = lektor_barc_pwa:BarcPwaPlugin"]},
)
