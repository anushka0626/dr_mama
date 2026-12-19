"""Extract contact cells from the original Pune directory without writing a dump."""
import json
import re
import sys
import fitz

rows = []
with fitz.open(sys.argv[1]) as pdf:
    for page in list(pdf)[:151]:
        spans = sorted(
            (round(s["bbox"][1], 1), round(s["bbox"][0]), s["text"].strip(), s["size"])
            for block in page.get_text("dict")["blocks"]
            for line in block.get("lines", [])
            for s in line["spans"] if s["text"].strip()
        )
        for y, x, text, size in spans:
            if size > 12 and x < 300:
                rows.append([page.number + 1, text, [], []])
            elif rows and 160 <= x < 300:
                rows[-1][2].append(text)
            elif rows and x >= 300:
                rows[-1][3].append(text)

result = []
for page, name, cells, address in rows:
    if not cells or not re.search(r"\b(katraj|bib[wv]ewadi)\b", " ".join(address), re.I):
        continue
    numbers = re.split(r"[,\s]+", cells[-1])
    if all(re.fullmatch(r"(?:[0-9]{7,8}|[0-9]{10})", n) for n in numbers):
        result.append(dict(page=page, name=name, phones=numbers))
print(json.dumps(result))

