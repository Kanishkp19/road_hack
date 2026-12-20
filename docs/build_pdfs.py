"""Build docs/idea.pdf from idea.md and docs/deck.pdf from deck.html, using Chrome's print-to-PDF."""
import html
import re
import subprocess
import tempfile
from pathlib import Path

DOCS = Path(__file__).parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
STYLE = ("@page{size:A4;margin:14mm}body{font:10.5pt/1.4 Helvetica,Arial,sans-serif;color:#171a21}"
         "h1{font-size:18pt;margin:0 0 4pt}h2{font-size:12.5pt;margin:10pt 0 3pt}p,ul{margin:3pt 0}"
         "a{color:#14507a;word-break:break-all}")


def inline(text: str) -> str:
    """Bold, italic and bare links."""
    text = html.escape(text, quote=False)
    text = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", text)
    text = re.sub(r"\*([^*]+)\*", r"<i>\1</i>", text)
    return re.sub(r"(https?://\S+)", r'<a href="\1">\1</a>', text)


def to_html(markdown: str) -> str:
    """Only what idea.md uses: headings, paragraphs and one level of bullets."""
    blocks: list[tuple[str, str]] = []
    for line in markdown.splitlines():
        if not line.strip():
            blocks.append(("", ""))
        elif line.startswith("#"):
            blocks.append(("h1" if line.startswith("# ") else "h2", line.lstrip("# ")))
        elif line.startswith("- "):
            blocks.append(("li", line[2:]))
        elif blocks and blocks[-1][0] in ("p", "li"):
            blocks[-1] = (blocks[-1][0], f"{blocks[-1][1]} {line.strip()}")
        else:
            blocks.append(("p", line.strip()))
    body = "".join(f"<{tag}>{inline(text)}</{tag}>" for tag, text in blocks if tag)
    body = re.sub(r"((?:<li>.*?</li>)+)", r"<ul>\1</ul>", body)
    return f"<!doctype html><meta charset=utf-8><style>{STYLE}</style>{body}"


def pdf(page: Path, out: Path) -> None:
    """Print a local HTML file to PDF."""
    subprocess.run([CHROME, "--headless=new", "--no-pdf-header-footer", f"--print-to-pdf={out}", page.resolve().as_uri()],
                   check=True, capture_output=True, timeout=90)


def main() -> None:
    """Build both files."""
    with tempfile.TemporaryDirectory() as tmp:
        page = Path(tmp) / "idea.html"
        page.write_text(to_html((DOCS / "idea.md").read_text()))
        pdf(page, DOCS / "idea.pdf")
    pdf(DOCS / "deck.html", DOCS / "deck.pdf")


if __name__ == "__main__":
    main()
