import json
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
    with zipfile.ZipFile(archive) as source:
        identity = json.loads(source.read("preview-build.json"))
        if (
            identity["pr_head_sha"] != os.environ["PR_HEAD_SHA"]
            or identity["build_sha"] != os.environ["BUILD_SHA"]
            or identity["run_id"] != os.environ["BUILD_RUN"]
            or identity["run_attempt"] != os.environ["BUILD_ATTEMPT"]
        ):
            raise ValueError("Preview archive does not match the triggering build")
        target.mkdir(exist_ok=False)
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
    (archive,) = (Path(os.environ["RUNNER_TEMP"]) / "web-preview").iterdir()
    extract(archive, Path(sys.argv[1]))
