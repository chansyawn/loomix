import os
import re
import shutil
import stat
import sys
import zipfile
from pathlib import Path


def extract(archive: Path, target: Path) -> None:
    allowed = re.compile(
        r"(?:client/(?:assets/[\w.-]+|icons/[\w.-]+\.png|logo\.png|manifest\.webmanifest|resource-version\.json)"
        r"|server/(?:index\.js|assets/[\w.-]+\.js)"
        r"|preview-source-maps/assets/[\w.-]+\.(?:js|map))",
        re.ASCII,
    )
    target.mkdir(exist_ok=False)
    with zipfile.ZipFile(archive) as source:
        for item in source.infolist():
            if item.is_dir() or not allowed.fullmatch(item.filename):
                continue
            if stat.S_IFMT(item.external_attr >> 16) not in (0, stat.S_IFREG):
                raise ValueError(f"Expected regular file: {item.filename}")
            destination = target / item.filename
            destination.parent.mkdir(parents=True, exist_ok=True)
            with source.open(item) as original, destination.open("xb") as output:
                shutil.copyfileobj(original, output)


if __name__ == "__main__":
    extract(Path(os.environ["RUNNER_TEMP"]) / "web-preview.zip", Path(sys.argv[1]))
