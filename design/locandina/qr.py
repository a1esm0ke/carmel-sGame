# QR code (versione 3, correzione M, modo byte) senza librerie esterne, sul modello di Project Nayuki.
# Uso: python qr.py "https://nido.ournest.workers.dev" qr.svg
# Alla fine rilegge il simbolo (formato, maschera, dati, Reed-Solomon) per controllare che sia giusto.
import sys

VER, SIZE = 3, 29
DATA_CW, ECC_CW = 44, 26          # versione 3-M: 70 parole, 1 blocco
ECL_BITS = 0                       # M = 00

def gf_mul(x, y):
    z = 0
    for i in range(7, -1, -1):
        z = (z << 1) ^ ((z >> 7) * 0x11D)
        z ^= ((y >> i) & 1) * x
    return z & 0xFF

def rs_divisor(deg):
    res = [0] * (deg - 1) + [1]
    root = 1
    for _ in range(deg):
        for j in range(deg):
            res[j] = gf_mul(res[j], root)
            if j + 1 < deg:
                res[j] ^= res[j + 1]
        root = gf_mul(root, 0x02)
    return res

def rs_remainder(data, div):
    res = [0] * len(div)
    for b in data:
        f = b ^ res.pop(0)
        res.append(0)
        for i, c in enumerate(div):
            res[i] ^= gf_mul(c, f)
    return res

def codewords(text):
    raw = text.encode('utf-8')
    bits = [0, 1, 0, 0] + [(len(raw) >> i) & 1 for i in range(7, -1, -1)]
    for b in raw:
        bits += [(b >> i) & 1 for i in range(7, -1, -1)]
    cap = DATA_CW * 8
    assert len(bits) <= cap, 'testo troppo lungo per la versione 3-M'
    bits += [0] * min(4, cap - len(bits))
    bits += [0] * ((8 - len(bits) % 8) % 8)
    data = [int(''.join(map(str, bits[i:i + 8])), 2) for i in range(0, len(bits), 8)]
    pad = 0xEC
    while len(data) < DATA_CW:
        data.append(pad)
        pad ^= 0xEC ^ 0x11
    return data + rs_remainder(data, rs_divisor(ECC_CW))

MASKS = [
    lambda x, y: (x + y) % 2 == 0, lambda x, y: y % 2 == 0, lambda x, y: x % 3 == 0, lambda x, y: (x + y) % 3 == 0,
    lambda x, y: (x // 3 + y // 2) % 2 == 0, lambda x, y: x * y % 2 + x * y % 3 == 0,
    lambda x, y: (x * y % 2 + x * y % 3) % 2 == 0, lambda x, y: ((x + y) % 2 + x * y % 3) % 2 == 0,
]

def format_bits(mask):
    data = (ECL_BITS << 3) | mask
    rem = data
    for _ in range(10):
        rem = (rem << 1) ^ ((rem >> 9) * 0x537)
    return ((data << 10) | rem) ^ 0x5412

class QR:
    def __init__(self):
        self.m = [[False] * SIZE for _ in range(SIZE)]
        self.fn = [[False] * SIZE for _ in range(SIZE)]
    def set(self, x, y, dark, fn=True):
        self.m[y][x] = dark
        if fn:
            self.fn[y][x] = True
    def functions(self):
        for i in range(SIZE):
            self.set(6, i, i % 2 == 0)
            self.set(i, 6, i % 2 == 0)
        for cx, cy in ((3, 3), (SIZE - 4, 3), (3, SIZE - 4)):
            for dy in range(-4, 5):
                for dx in range(-4, 5):
                    x, y = cx + dx, cy + dy
                    if 0 <= x < SIZE and 0 <= y < SIZE:
                        d = max(abs(dx), abs(dy))
                        self.set(x, y, d not in (2, 4))
        for dy in range(-2, 3):                      # allineamento in (22, 22)
            for dx in range(-2, 3):
                self.set(22 + dx, 22 + dy, max(abs(dx), abs(dy)) != 1)
        self.draw_format(0)
    def draw_format(self, mask):
        b = format_bits(mask)
        bit = lambda i: (b >> i) & 1 == 1
        for i in range(0, 6):
            self.set(8, i, bit(i))
        self.set(8, 7, bit(6)); self.set(8, 8, bit(7)); self.set(7, 8, bit(8))
        for i in range(9, 15):
            self.set(14 - i, 8, bit(i))
        for i in range(0, 8):
            self.set(SIZE - 1 - i, 8, bit(i))
        for i in range(8, 15):
            self.set(8, SIZE - 15 + i, bit(i))
        self.set(8, SIZE - 8, True)
    def order(self):
        out = []
        right = SIZE - 1
        while right >= 1:
            if right == 6:
                right = 5
            for vert in range(SIZE):
                for j in range(2):
                    x = right - j
                    up = ((right + 1) & 2) == 0
                    y = SIZE - 1 - vert if up else vert
                    if not self.fn[y][x]:
                        out.append((x, y))
            right -= 2
        return out
    def place(self, cw):
        bits = [(c >> (7 - i)) & 1 for c in cw for i in range(8)]
        for k, (x, y) in enumerate(self.order()):
            self.m[y][x] = k < len(bits) and bits[k] == 1
    def apply_mask(self, mask):
        f = MASKS[mask]
        for y in range(SIZE):
            for x in range(SIZE):
                if not self.fn[y][x] and f(x, y):
                    self.m[y][x] = not self.m[y][x]

def penalty(m):
    p = 0
    lines = [row for row in m] + [[m[y][x] for y in range(SIZE)] for x in range(SIZE)]
    for line in lines:
        run, prev = 0, None
        for v in line:
            run = run + 1 if v == prev else 1
            prev = v
            if run == 5: p += 3
            elif run > 5: p += 1
        s = ''.join('1' if v else '0' for v in line)
        p += 40 * (s.count('10111010000') + s.count('00001011101'))
    for y in range(SIZE - 1):
        for x in range(SIZE - 1):
            if m[y][x] == m[y][x + 1] == m[y + 1][x] == m[y + 1][x + 1]:
                p += 3
    dark = sum(v for row in m for v in row)
    k = abs(dark * 20 - SIZE * SIZE * 10) // (SIZE * SIZE)
    return p + k * 10

def build(text):
    cw = codewords(text)
    best = None
    for mask in range(8):
        q = QR(); q.functions(); q.place(cw); q.apply_mask(mask); q.draw_format(mask)
        sc = penalty(q.m)
        if best is None or sc < best[0]:
            best = (sc, mask, q)
    return cw, best[1], best[2]

def check(q, cw, text):
    # rilegge il formato (le due copie), toglie la maschera, rilegge le parole e controlla Reed-Solomon
    read = lambda x, y: 1 if q.m[y][x] else 0
    a = sum(read(8, i) << i for i in range(6)) | read(8, 7) << 6 | read(8, 8) << 7 | read(7, 8) << 8
    a |= sum(read(14 - i, 8) << i for i in range(9, 15))
    b = sum(read(SIZE - 1 - i, 8) << i for i in range(8)) | sum(read(8, SIZE - 15 + i) << i for i in range(8, 15))
    assert a == b, 'le due copie del formato non coincidono'
    f = a ^ 0x5412
    ecl, mask = f >> 13, (f >> 10) & 7
    assert ecl == ECL_BITS and format_bits(mask) == a, 'formato sbagliato'
    bits = [read(x, y) ^ (1 if MASKS[mask](x, y) else 0) for x, y in q.order()]
    got = [int(''.join(map(str, bits[i:i + 8])), 2) for i in range(0, 70 * 8, 8)]
    assert got == cw, 'parole lette diverse da quelle scritte'
    assert rs_remainder(got[:DATA_CW], rs_divisor(ECC_CW)) == got[DATA_CW:], 'Reed-Solomon non torna'
    # i dati: modo byte, lunghezza, testo
    s = ''.join(format(c, '08b') for c in got[:DATA_CW])
    assert s[:4] == '0100'
    n = int(s[4:12], 2)
    txt = bytes(int(s[12 + 8 * i:20 + 8 * i], 2) for i in range(n)).decode('utf-8')
    assert txt == text, f'testo letto: {txt!r}'
    return mask, txt

def svg(q, border=4, dark='#2b1838'):
    n = SIZE + 2 * border
    path = ''.join(f'M{x + border},{y + border}h1v1h-1z' for y in range(SIZE) for x in range(SIZE) if q.m[y][x])
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n} {n}" shape-rendering="crispEdges">'
            f'<rect width="{n}" height="{n}" fill="#fff"/><path d="{path}" fill="{dark}"/></svg>')

if __name__ == '__main__':
    text, out = sys.argv[1], sys.argv[2]
    cw, mask, q = build(text)
    m, txt = check(q, cw, text)
    with open(out, 'w', encoding='utf-8') as fh:
        fh.write(svg(q))
    print(f'ok: versione 3-M, maschera {m}, rilegge {txt!r}')
