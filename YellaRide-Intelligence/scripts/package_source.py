"""Create a source-only archive; never walk local environments or evidence."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
FILES = (".env.example", ".gitignore", "alembic.ini", "pytest.ini", "README.md",
         "requirements.txt", "requirements-ml.txt")
TREES = {"app": {".py"}, "migrations": {".py", ".mako"}, "scripts": {".py", ".ps1"},
         "tests": {".py"}, "docs": {".md"}}


def sources():
    for name in FILES:
        yield ROOT / name
    for tree, extensions in TREES.items():
        for path in sorted((ROOT / tree).rglob("*")):
            if path.suffix not in extensions or not path.is_file():
                continue
            if any(part.startswith(".") or part == "__pycache__"
                   for part in path.relative_to(ROOT).parts):
                continue
            yield path


if __name__ == "__main__":
    with ZipFile(ROOT / "YellaRide-source.zip", "x", ZIP_DEFLATED) as archive:
        for source in sources():
            if source.resolve() != source.absolute():
                raise ValueError("Refusing linked source")
            archive.write(source, source.relative_to(ROOT))
