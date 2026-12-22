# Reads CrossWire's Nave module (zLD, public domain: crosswire.org, "Nave") into nave.json for build-bible-data.mjs.
# Run in the cache folder, after unzipping Nave.zip into nave/: python -I read-nave.py
import json
import struct
import zlib

base = 'nave/modules/lexdict/zld/nave/dict'
idx, dat, zdx, zdt = (open(base + e, 'rb').read() for e in ('.idx', '.dat', '.zdx', '.zdt'))
blocks = {}


def block(i):
    if i not in blocks:
        start, size = struct.unpack('<II', zdx[i * 8:i * 8 + 8])
        blocks[i] = zlib.decompress(zdt[start:start + size])
    return blocks[i]


out = []
for i in range(len(idx) // 8):
    start, size = struct.unpack('<II', idx[i * 8:i * 8 + 8])
    name, rest = dat[start:start + size].split(b'\n', 1)
    number, entry = struct.unpack('<II', rest[:8])
    b = block(number)
    at, length = struct.unpack('<II', b[4 + entry * 8:12 + entry * 8])
    out.append((name.strip().decode('utf8'), b[at:at + length].decode('utf8').rstrip('\0')))
json.dump(out, open('nave.json', 'w', encoding='utf8'), ensure_ascii=False)
