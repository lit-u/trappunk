#!/usr/bin/env python3
"""Build a compact, local profile city index from GeoNames cities500.zip."""
import collections
import pathlib
import re
import sys
import zipfile

src = pathlib.Path(sys.argv[1])
dest = pathlib.Path(__file__).resolve().parents[1] / "assets/profile-cities"
dest.mkdir(parents=True, exist_ok=True)
buckets = collections.defaultdict(list)
seen = set()
with zipfile.ZipFile(src) as z:
    for line in z.open("cities500.txt"):
        a = line.decode("utf-8").rstrip("\r\n").split("\t")
        local, ascii_name, country, population = a[1], a[2], a[8], int(a[14])
        if population < 5000 and country != "LT" and a[7] != "PPLC":
            continue
        if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 -]{0,19}", ascii_name):
            continue  # preserve legacy TF COMPETE city format; never truncate
        if not re.fullmatch(r"[A-Z]{2}", country):
            continue
        key = (ascii_name.lower(), country)
        row = (population, ascii_name, country, local if local != ascii_name else "")
        buckets[ascii_name[0].lower()].append(row)
count = 0
for bucket, rows in sorted(buckets.items()):
    lines = []
    for _, city, country, local in sorted(rows, key=lambda x: (-x[0], x[1], x[2])):
        key = (city.lower(), country)
        if key in seen:
            continue
        seen.add(key)
        lines.append("\t".join((city, country, local)).rstrip("\t"))
    count += len(lines)
    (dest / (bucket + ".txt")).write_text("\n".join(lines) + "\n", encoding="utf-8")
print(f"{count} cities in {len(buckets)} buckets")
