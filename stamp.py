"""Run before every push: python3 stamp.py
Gives the files a version made from their contents, so browsers never mix an old file with a new one."""
import hashlib, pathlib, re
root = pathlib.Path(__file__).parent
digest = hashlib.sha256()
page = (root / "index.html").read_text()
plain = re.sub(r"\?v=[0-9a-f]+", "", page)
digest.update(plain.encode())
for f in sorted([*root.glob("*.js"), *root.glob("*.css"), *root.glob("vendor/*.js")]):
    digest.update(f.read_bytes())
v = digest.hexdigest()[:10]
(root / "index.html").write_text(re.sub(r'"(site\.(?:js|css))"', rf'"\1?v={v}"', plain))
print("version", v)
