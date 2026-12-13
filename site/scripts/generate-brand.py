import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BRAND_DIR = ROOT / "site" / "public" / "brand"


def png_chunk(chunk_type: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(chunk_type + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + chunk_type + data + struct.pack(">I", crc)


def write_png(path: Path, width: int, height: int, rgba_rows: list[bytes]) -> None:
    raw = b"".join(b"\x00" + row for row in rgba_rows)
    header = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    data = (
        b"\x89PNG\r\n\x1a\n"
        + png_chunk(b"IHDR", header)
        + png_chunk(b"IDAT", zlib.compress(raw, 6))
        + png_chunk(b"IEND", b"")
    )
    path.write_bytes(data)


def render_icon(size: int) -> list[bytes]:
    bg = (21, 25, 29, 255)
    surface = (29, 37, 42, 255)
    accent = (100, 182, 159, 255)
    ink = (228, 233, 233, 255)
    rows: list[bytes] = []
    for y in range(size):
        row = bytearray()
        ny = y / max(1, size - 1)
        for x in range(size):
            nx = x / max(1, size - 1)
            px = bg
            if 0.08 <= nx <= 0.92 and 0.08 <= ny <= 0.92:
                px = surface
            if 0.16 <= nx <= 0.84 and 0.64 <= ny <= 0.69:
                px = accent
            if 0.22 <= nx <= 0.34 and 0.44 <= ny <= 0.62:
                px = ink
            if 0.42 <= nx <= 0.56 and 0.32 <= ny <= 0.62:
                px = accent
            if 0.64 <= nx <= 0.78 and 0.48 <= ny <= 0.62:
                px = ink
            if 0.20 <= nx <= 0.80 and 0.20 <= ny <= 0.25:
                px = (158, 169, 173, 255)
            row.extend(px)
        rows.append(bytes(row))
    return rows


def render_og(width: int, height: int) -> list[bytes]:
    rows: list[bytes] = []
    for y in range(height):
        ny = y / max(1, height - 1)
        r = int(21 + (29 - 21) * ny)
        g = int(25 + (37 - 25) * ny)
        b = int(29 + (42 - 29) * ny)
        row = bytearray()
        for x in range(width):
            nx = x / max(1, width - 1)
            px = (r, g, b, 255)
            if 0.08 <= nx <= 0.92 and 0.72 <= ny <= 0.73:
                px = (100, 182, 159, 255)
            elif 0.12 <= nx <= 0.18 and 0.52 <= ny <= 0.70:
                px = (228, 233, 233, 255)
            elif 0.21 <= nx <= 0.27 and 0.38 <= ny <= 0.70:
                px = (100, 182, 159, 255)
            elif 0.30 <= nx <= 0.36 and 0.46 <= ny <= 0.70:
                px = (158, 169, 173, 255)
            row.extend(px)
        rows.append(bytes(row))
    return rows


def main() -> None:
    BRAND_DIR.mkdir(parents=True, exist_ok=True)
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">'
        '<rect width="64" height="64" rx="12" fill="#15191D"/>'
        '<path d="M12 24C16 18 24 16 32 18C40 20 46 16 52 22" stroke="#9EA9AD" stroke-width="2.5" stroke-linecap="round"/>'
        '<rect x="14" y="34" width="8" height="12" rx="1.5" fill="#E4E9E9"/>'
        '<rect x="28" y="26" width="8" height="20" rx="1.5" fill="#64B69F"/>'
        '<rect x="42" y="38" width="8" height="8" rx="1.5" fill="#E4E9E9"/>'
        '<line x1="10" y1="50" x2="54" y2="50" stroke="#64B69F" stroke-width="2.5" stroke-linecap="round"/>'
        "</svg>\n"
    )
    (BRAND_DIR / "mark.svg").write_text(svg, encoding="utf-8")
    (BRAND_DIR / "favicon.svg").write_text(svg, encoding="utf-8")

    for name, size in [
        ("favicon-16x16.png", 16),
        ("favicon-32x32.png", 32),
        ("apple-touch-icon.png", 180),
        ("icon-192.png", 192),
        ("icon-512.png", 512),
    ]:
        write_png(BRAND_DIR / name, size, size, render_icon(size))

    write_png(BRAND_DIR / "og-preview.png", 1200, 630, render_og(1200, 630))
    print(f"Generated brand assets in {BRAND_DIR}")


if __name__ == "__main__":
    main()
