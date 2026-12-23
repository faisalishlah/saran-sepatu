#!/usr/bin/env python3
"""
Download verified pure-white studio side-profile running shoe product photos,
strip white/off-white backdrops via border-seeded BFS flood-fill (preserving
white midsoles/uppers), remove small disconnected corner logos/specks,
auto-crop tightly, resize to fit 480x280, and save as transparent WebP files
in public/images/shoes/<slug>.webp.

Also generates a contact sheet PNG on #F8F9FB for visual QA.
"""
from __future__ import annotations

import concurrent.futures
import io
import json
import ssl
import urllib.request
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "images" / "shoes"
SCRATCH_DIR = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/"
    "68e401da-6070-44df-9818-9ac0cdcc1d38/scratch"
)
CONTACT_SHEET = SCRATCH_DIR / "shoe_contact_sheet.png"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
}

TARGET_W, TARGET_H = 480, 280

# Verified pure-white studio side-profile product photo URLs (56/56)
# Local (22): Official Shopify CDNs (910.id, mills.co.id), Kanky CloudFront,
#             Specs official catalog, Ortuseight/Blibli/Tokopedia studio shots
# Global (34): StockX pure-white studio side-profile shots
SHOE_SOURCES: dict[str, list[str]] = {
    # --- LOCAL: Ortuseight (5) ---
    "ortuseight-hyperblast-2-0": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/96/MTA-182255136/brd-19594_ortuseight-sepatu-running-hyperblast-2-0-tosca-ortrange_full01-9cc68d88.jpg",
    ],
    "ortuseight-hyperfuse-2-0": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/92/MTA-182253215/brd-19594_ortuseight-sepatu-running-hyperfuse-3-0-electricity-vermillion_full01-37287f82.jpg",
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/98/MTA-185016319/prochamps_sepatu_running_ortuseight_hyperfuse_3-1_white_peach_full06_p1m9gyek.webp",
    ],
    "ortuseight-hypersonic-2-0": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/95/MTA-182255070/brd-19594_ortuseight-sepatu-marathon-running-hypersonic-2-0-white-ortrange_full01-42ccf263.jpg",
    ],
    "ortuseight-solar": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/93/MTA-184254114/brd-19594_full01-e3331db1.webp",
    ],
    "ortuseight-hyperglide-3-0": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/93/MTA-182253206/brd-19594_ortuseight-sepatu-running-hyperglide-3-1-white-indigo_full01-c7278691.jpg",
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/96/MTA-184254107/brd-19594_full01-905a9bcf.webp",
    ],
    # --- LOCAL: 910 Nineten (6) ---
    "910-nineten-haze-1-5": [
        "https://images.tokopedia.net/img/cache/700/aphluv/1997/1/1/e2524aa6258e4663b03faea0bef995a6~.jpeg.webp",
        "https://images.tokopedia.net/img/cache/700/aphluv/1997/1/1/f1b46c7764464b7ab7601de292e5cc84~.jpeg.webp",
    ],
    "910-nineten-haze-vision": [
        "https://cdn.shopify.com/s/files/1/0670/0371/1670/files/1-5_09042747-dd07-4a36-aa47-599bbb2d6950.png?v=1731613181",
    ],
    "910-nineten-geist-ekiden": [
        "https://cdn.shopify.com/s/files/1/0670/0371/1670/files/Untitled_design_25.png?v=1750239835",
    ],
    "910-nineten-hiroshi": [
        "https://cdn.shopify.com/s/files/1/0670/0371/1670/files/01_516eb675-e2d5-4a21-b715-54a0e9f414c0.png?v=1794278579",
    ],
    "910-nineten-yuza-evo": [
        "https://cdn.shopify.com/s/files/1/0670/0371/1670/files/1-1_cb74f08a-fe4c-4e4b-af1a-d7abbeb2fdc8.png?v=1731613182",
    ],
    "910-nineten-fuze-pro": [
        # Real verified model: 910 Nineten Geist Ekiden Elite X
        "https://cdn.shopify.com/s/files/1/0670/0371/1670/files/01_ac433dd1-0832-4896-a3b6-0dcb8777209d.png?v=1786764297",
    ],
    # --- LOCAL: Mills (4) ---
    "mills-enermax-dynaplate": [
        "https://cdn.shopify.com/s/files/1/0852/5457/0263/files/5304-9100710_-_white_black_off_white.png?v=1746505251",
    ],
    "mills-treximo-omega": [
        "https://cdn.shopify.com/s/files/1/0852/5457/0263/files/sg-11134201-7rccx-lqyftd4cdt47d9_2cad320a-ce0e-4b6b-9b15-c0a3b775e6b8.jpg?v=1796811584",
    ],
    "mills-enermax-cushion": [
        "https://cdn.shopify.com/s/files/1/0852/5457/0263/files/9104004_-_white_pine_green_purple.png?v=1746435213",
    ],
    "mills-enermax-fly": [
        # Real verified model: Mills Enerstrike Fly M3
        "https://cdn.shopify.com/s/files/1/0852/5457/0263/files/mills-sepatu-lari-running-shoes-enerstrike-fly-m3-navycyanbluehotpink-9108904-enerstrike_fly_m3-06.png?v=1775124893",
    ],
    # --- LOCAL: Specs (3) ---
    "specs-coanda-sv": [
        "https://www.specs.id/media/catalog/product/s/p/spe1040211_1.jpg",
    ],
    "specs-ignition-radar": [
        # Real verified model: Specs Ignition Streak SV Subs1
        "https://www.specs.id/media/catalog/product/s/p/spe1040098_1.jpg",
    ],
    "specs-swervo-running": [
        # Real verified model: Specs Flybird SV Subs1
        "https://www.fisik.id/media/catalog/product/s/p/spe1040083_1.jpg",
    ],
    # --- LOCAL: Ardiles (3) ---
    "ardiles-nfinity-flash": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/94/MTA-166405403/ardiles_ardiles_nfinity_flash_active_sepatu_running_-blue_citroen_full01_d4anw3c5.jpg",
    ],
    "ardiles-nfinity-raiton": [
        "https://images.tokopedia.net/img/cache/700/aphluv/1997/1/1/c1123733bfdb4abe8e8b8cc3cbc26b26~.jpeg.webp",
    ],
    "ardiles-nfinity-burst": [
        "https://images.tokopedia.net/img/cache/700/VqbcmM/2025/3/22/e42b9855-ea1c-4535-9f0c-6acfc09ed1e3.jpg.webp",
        "https://images.tokopedia.net/img/cache/700/aphluv/1997/1/1/71ce2ca7cf1e4219bc738d67be0d7a30~.image",
    ],
    # --- LOCAL: Kanky (1) ---
    "kanky-story-honjo": [
        "https://d2kchovjbwl1tk.cloudfront.net/vendor/11367/product/Honjo___Khaki_1755246708870.jpg",
    ],
    # --- GLOBAL: Nike (7) ---
    "nike-pegasus-41": [
        "https://images.stockx.com/images/Nike-Air-Zoom-Pegasus-41-Pure-Platinum.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "nike-vomero-18": [
        "https://images.stockx.com/360/Nike-Vomero-18-White-Blue-Hero-Black/Images/Nike-Vomero-18-White-Blue-Hero-Black/Lv2/img01.jpg?w=640&h=420&q=88",
        "https://images.stockx.com/360/Nike-Vomero-18-Black-Game-Royal/Images/Nike-Vomero-18-Black-Game-Royal/Lv2/img01.jpg?w=640&h=420&q=88",
    ],
    "nike-invincible-3": [
        "https://images.stockx.com/360/Nike-Invincible-3-White-University-Red-Photo-Blue-Black/Images/Nike-Invincible-3-White-University-Red-Photo-Blue-Black/Lv2/img01.jpg?w=640&h=420&q=88",
        "https://images.stockx.com/images/Nike-Invincible-Run-3-White-Cobalt-Bliss-Product.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "nike-zoom-fly-6": [
        "https://images.stockx.com/images/Nike-Zoom-Fly-6-Citron-Pulse-Indigo-Burst.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
        "https://images.stockx.com/360/Nike-Zoom-Fly-6-White-Pure-Platinum-Obsidian-Mist-Gridiron/Images/Nike-Zoom-Fly-6-White-Pure-Platinum-Obsidian-Mist-Gridiron/Lv2/img01.jpg?w=640&h=420&q=88",
    ],
    "nike-vaporfly-3": [
        "https://images.stockx.com/360/Nike-ZoomX-Vaporfly-3-Sea-Glass-Bright-Mandarin/Images/Nike-ZoomX-Vaporfly-3-Sea-Glass-Bright-Mandarin/Lv2/img01.jpg?w=640&h=420&q=88",
        "https://images.stockx.com/360/Nike-ZoomX-Vaporfly-3-Total-Orange-Cobalt-Bliss/Images/Nike-ZoomX-Vaporfly-3-Total-Orange-Cobalt-Bliss/Lv2/img01.jpg?w=640&h=420&q=88",
    ],
    "nike-alphafly-3": [
        "https://images.stockx.com/360/Nike-Alphafly-3-Volt-Concord/Images/Nike-Alphafly-3-Volt-Concord/Lv2/img01.jpg?w=640&h=420&q=88",
    ],
    "nike-pegasus-trail-5": [
        "https://images.stockx.com/images/Nike-Pegasus-Trail-5-Court-Blue-Cedar.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
        "https://images.stockx.com/images/Nike-Pegasus-Trail-5-Black-Anthracite.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    # --- GLOBAL: Adidas (6) ---
    "adidas-adizero-sl2": [
        "https://images.stockx.com/images/adidas-Adizero-SL2-Cloud-White-Core-Black-Dash-Grey.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
        "https://images.stockx.com/360/adidas-Adizero-Sl2-Cloud-White-Core-Black-Orange/Images/adidas-Adizero-Sl2-Cloud-White-Core-Black-Orange/Lv2/img01.jpg?w=640&h=420&q=88",
    ],
    "adidas-adizero-evo-sl": [
        "https://images.stockx.com/360/adidas-Adizero-Evo-SL-White-Black/Images/adidas-Adizero-Evo-SL-White-Black/Lv2/img01.jpg?w=640&h=420&q=88",
    ],
    "adidas-adizero-boston-12": [
        "https://images.stockx.com/360/adidas-Adizero-Boston-12-Cloud-White-Core-Black-Night-Metallic/Images/adidas-Adizero-Boston-12-Cloud-White-Core-Black-Night-Metallic/Lv2/img01.jpg?w=640&h=420&q=88",
    ],
    "adidas-adizero-adios-pro-4": [
        "https://images.stockx.com/360/adidas-Adizero-Adios-Pro-4-White-Black/Images/adidas-Adizero-Adios-Pro-4-White-Black/Lv2/img01.jpg?w=640&h=420&q=88",
    ],
    "adidas-supernova-rise-2": [
        "https://images.stockx.com/images/adidas-Supernova-Rise-2-Cloud-White-Dark-Blue-Pure-Ruby.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
        "https://images.stockx.com/images/adidas-Supernova-Rise-2-Orbit-Grey-Matte-Silver-Wonder-Beige.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "adidas-terrex-agravic-speed": [
        "https://images.stockx.com/images/adidas-Terrex-Agravic-Speed-Trail-Lucid-Lemon-Core-Black-Dash-Grey.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    # --- GLOBAL: ASICS (7) ---
    "asics-novablast-5": [
        "https://images.stockx.com/images/ASICS-Novablast-5-Gravel-White.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
        "https://images.stockx.com/360/ASICS-Novablast-5-Black-Blue-Fade/Images/ASICS-Novablast-5-Black-Blue-Fade/Lv2/img01.jpg?w=640&h=420&q=88",
    ],
    "asics-superblast-2": [
        "https://images.stockx.com/360/ASICS-Superblast-2-Paris/Images/ASICS-Superblast-2-Paris/Lv2/img01.jpg?w=640&h=420&q=88",
        "https://images.stockx.com/images/ASICS-Superblast-2-Blue-Fade-Edo-Purple.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "asics-gel-kayano-31": [
        "https://images.stockx.com/360/ASICS-Gel-Kayano-31-Black/Images/ASICS-Gel-Kayano-31-Black/Lv2/img01.jpg?w=640&h=420&q=88",
    ],
    "asics-gel-nimbus-27": [
        "https://images.stockx.com/images/ASICS-Gel-Nimbus-27-Black-Graphite-Grey-Womens.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "asics-magic-speed-4": [
        "https://images.stockx.com/images/ASICS-Magic-Speed-4-White-Black.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "asics-metaspeed-sky-paris": [
        "https://images.stockx.com/360/ASICS-Metaspeed-Sky-Paris-Sunrise-Red/Images/ASICS-Metaspeed-Sky-Paris-Sunrise-Red/Lv2/img01.jpg?w=640&h=420&q=88",
    ],
    "asics-trabuco-max-3": [
        "https://images.stockx.com/images/ASICS-TRabuco-Max-3-Cool-Matcha-Black.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    # --- GLOBAL: Hoka (6) ---
    "hoka-clifton-9": [
        "https://images.stockx.com/images/Hoka-One-One-Clifton-9-Cerise-Cloudless.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
        "https://images.stockx.com/360/Hoka-One-One-Clifton-9-Golden-Lichen/Images/Hoka-One-One-Clifton-9-Golden-Lichen/Lv2/img01.jpg?w=640&h=420&q=88",
    ],
    "hoka-mach-6": [
        "https://images.stockx.com/images/Hoka-One-One-Mach-6-Black-Electric-Tangerine.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
        "https://images.stockx.com/360/Hoka-One-One-Mach-6-Black-White/Images/Hoka-One-One-Mach-6-Black-White/Lv2/img01.jpg?w=640&h=420&q=88",
    ],
    "hoka-bondi-9": [
        "https://images.stockx.com/images/Hoka-One-One-Bondi-9-White-Hoka-Blue.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
        "https://images.stockx.com/images/Hoka-One-One-Bondi-9-Varsity-Navy-Nautical-Blue.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "hoka-arahi-7": [
        "https://images.stockx.com/images/Hoka-One-One-Arahi-7-Blanc-De-Blanc-Virtual-Blue.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
        "https://images.stockx.com/images/Hoka-One-One-Arahi-7-Black-White.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "hoka-rocket-x-2": [
        "https://images.stockx.com/360/Hoka-One-One-Rocket-X-2-Black-Multi/Images/Hoka-One-One-Rocket-X-2-Black-Multi/Lv2/img01.jpg?w=640&h=420&q=88",
    ],
    "hoka-speedgoat-6": [
        "https://images.stockx.com/images/Hoka-One-One-Speedgoat-6-White-Neon-Tangerine.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
        "https://images.stockx.com/images/Hoka-One-One-Speedgoat-6-Putty-Blue-Twilight.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    # --- GLOBAL: New Balance (4) ---
    "new-balance-fuelcell-rebel-v4": [
        "https://images.stockx.com/images/New-Balance-FuelCell-Rebel-v4-Cyber-Jade.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
        "https://images.stockx.com/360/New-Balance-FuelCell-Rebel-v4-Hot-Mango-Black/Images/New-Balance-FuelCell-Rebel-v4-Hot-Mango-Black/Lv2/img01.jpg?w=640&h=420&q=88",
    ],
    "new-balance-1080v14": [
        "https://images.stockx.com/images/New-Balance-Fresh-Foam-1080v14-Light-Chrome-Blue-Ice-Blue-Sea-Salt.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
        "https://images.stockx.com/images/New-Balance-Fresh-Foam-X-1080v14-White-Silver-Metallic-Sea-Salt.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "new-balance-860v14": [
        "https://images.stockx.com/images/New-Balance-Fresh-Foam-X-860v14-Blue-Oasis-White-True-Red.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
        "https://images.stockx.com/images/New-Balance-Fresh-Foam-X-860v14-White-Black-Sea-Salt.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "new-balance-sc-elite-v4": [
        "https://images.stockx.com/360/New-Balance-FuelCell-SuperComp-Elite-v4-White-Bleached-Lime-Glo-Hot-Mango/Images/New-Balance-FuelCell-SuperComp-Elite-v4-White-Bleached-Lime-Glo-Hot-Mango/Lv2/img01.jpg?w=640&h=420&q=88",
        "https://images.stockx.com/images/New-Balance-FuelCell-Supercomp-Elite-V4-District-Vision-Black.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    # --- GLOBAL: Saucony / Brooks / Mizuno (4) ---
    "saucony-endorphin-speed-4": [
        "https://images.stockx.com/images/Saucony-Endorphin-Speed-4-Solar.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
        "https://images.stockx.com/images/Saucony-Endorphin-Speed-4-Citron-Navy.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "saucony-ride-18": [
        "https://images.stockx.com/images/Saucony-Ride-18-Pollen-Pepper.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
        "https://images.stockx.com/images/Saucony-Ride-18-Black-White.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "brooks-adrenaline-gts-24": [
        "https://images.stockx.com/images/Brooks-Adrenaline-GTS-24-Black-White.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "mizuno-neo-vista": [
        "https://images.stockx.com/images/Mizuno-Neo-Vista-Onihayai-Pack.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
        "https://images.stockx.com/images/Mizuno-Neo-Vista-2-White-Iris-Bloom.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
}


def download_bytes(url: str) -> bytes:
    ctx = ssl.create_default_context()
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20, context=ctx) as r:
        return r.read()


def has_real_transparency(img: Image.Image) -> bool:
    if img.mode != "RGBA":
        return False
    alpha = img.getchannel("A")
    w, h = img.size
    samples = [
        alpha.getpixel((0, 0)),
        alpha.getpixel((w - 1, 0)),
        alpha.getpixel((0, h - 1)),
        alpha.getpixel((w - 1, h - 1)),
        alpha.getpixel((w // 2, 0)),
        alpha.getpixel((w // 2, h - 1)),
    ]
    return sum(1 for a in samples if a < 20) >= 4


def is_backdrop(r: int, g: int, b: int) -> bool:
    mx = max(r, g, b)
    mn = min(r, g, b)
    return r >= 232 and g >= 232 and b >= 232 and (mx - mn) <= 18


def remove_bg_floodfill(img: Image.Image) -> Image.Image:
    """Border-seeded BFS flood-fill so white midsoles/uppers stay untouched."""
    img = img.convert("RGBA")
    if has_real_transparency(img):
        return img

    w, h = img.size
    if max(w, h) > 900:
        scale = 900 / max(w, h)
        img = img.resize((int(w * scale), int(h * scale)), Image.Resampling.LANCZOS)
        w, h = img.size

    px = img.load()
    visited = bytearray(w * h)
    bg = bytearray(w * h)
    q: deque[tuple[int, int]] = deque()

    def seed(x: int, y: int) -> None:
        idx = y * w + x
        if visited[idx]:
            return
        r, g, b, a = px[x, y]
        if a < 10 or is_backdrop(r, g, b):
            visited[idx] = 1
            bg[idx] = 1
            q.append((x, y))

    for x in range(w):
        seed(x, 0)
        seed(x, h - 1)
    for y in range(h):
        seed(0, y)
        seed(w - 1, y)

    while q:
        x, y = q.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not visited[idx]:
                    r, g, b, a = px[nx, ny]
                    if a < 10 or is_backdrop(r, g, b):
                        visited[idx] = 1
                        bg[idx] = 1
                        q.append((nx, ny))

    out = img.copy()
    opx = out.load()
    for y in range(h):
        row = y * w
        for x in range(w):
            if bg[row + x]:
                r, g, b, _ = opx[x, y]
                opx[x, y] = (r, g, b, 0)

    # Soft 1px feathering on boundary pixels adjacent to transparent bg
    for y in range(1, h - 1):
        row = y * w
        for x in range(1, w - 1):
            if not bg[row + x]:
                adj_bg = (
                    bg[row + x - 1]
                    or bg[row + x + 1]
                    or bg[row - w + x]
                    or bg[row + w + x]
                )
                if adj_bg:
                    r, g, b, a = opx[x, y]
                    mx, mn = max(r, g, b), min(r, g, b)
                    if r >= 220 and g >= 220 and b >= 220 and (mx - mn) <= 22:
                        lum = (r + g + b) / 3.0
                        fade = max(0.18, min(1.0, (248 - lum) / 28.0))
                        opx[x, y] = (r, g, b, int(a * fade))
    return out


def strip_floating_components(img: Image.Image) -> Image.Image:
    """
    Find 4-connected foreground components (alpha > 20) and keep only
    components with size >= 12% of the largest component. This cleanly strips
    small floating corner brand logos (e.g., Mills / Ardiles) and specks
    while keeping the entire shoe silhouette intact.
    """
    w, h = img.size
    px = img.load()
    labels = [-1] * (w * h)
    sizes: list[int] = []
    q: deque[tuple[int, int]] = deque()

    for y in range(h):
        row = y * w
        for x in range(w):
            idx = row + x
            if labels[idx] == -1 and px[x, y][3] > 20:
                comp_id = len(sizes)
                labels[idx] = comp_id
                count = 1
                q.append((x, y))
                while q:
                    cx, cy = q.popleft()
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < w and 0 <= ny < h:
                            nidx = ny * w + nx
                            if labels[nidx] == -1 and px[nx, ny][3] > 20:
                                labels[nidx] = comp_id
                                count += 1
                                q.append((nx, ny))
                sizes.append(count)

    if not sizes:
        return img

    max_size = max(sizes)
    threshold = max_size * 0.12
    keep = [s >= threshold for s in sizes]

    out = img.copy()
    opx = out.load()
    for y in range(h):
        row = y * w
        for x in range(w):
            lbl = labels[row + x]
            if lbl != -1 and not keep[lbl]:
                r, g, b, _ = opx[x, y]
                opx[x, y] = (r, g, b, 0)
    return out


def autocrop_and_fit(img: Image.Image) -> Image.Image:
    alpha = img.getchannel("A")
    bbox = alpha.point(lambda p: 255 if p > 12 else 0).getbbox()
    if not bbox:
        return img

    x0, y0, x1, y1 = bbox
    cw, ch = x1 - x0, y1 - y0
    pad_x = max(2, int(cw * 0.05))
    pad_y = max(2, int(ch * 0.06))
    x0 = max(0, x0 - pad_x)
    y0 = max(0, y0 - pad_y)
    x1 = min(img.width, x1 + pad_x)
    y1 = min(img.height, y1 + pad_y)
    cropped = img.crop((x0, y0, x1, y1))

    scale = min((TARGET_W - 16) / cropped.width, (TARGET_H - 16) / cropped.height)
    nw = max(1, int(cropped.width * scale))
    nh = max(1, int(cropped.height * scale))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (TARGET_W, TARGET_H), (0, 0, 0, 0))
    canvas.paste(resized, ((TARGET_W - nw) // 2, (TARGET_H - nh) // 2), resized)
    return canvas


def process_one(item: tuple[str, list[str]]) -> tuple[str, bool, str, str]:
    slug, urls = item
    last_err = ""
    for url in urls:
        try:
            raw = download_bytes(url)
            img = Image.open(io.BytesIO(raw))
            if img.width < 120 or img.height < 120:
                last_err = f"too small ({img.size})"
                continue
            cut = remove_bg_floodfill(img)
            cut = strip_floating_components(cut)
            alpha = cut.getchannel("A")
            hist = alpha.histogram()
            total = cut.width * cut.height
            trans_pct = (hist[0] / total) * 100.0
            final = autocrop_and_fit(cut)
            out_path = OUT_DIR / f"{slug}.webp"
            final.save(out_path, "WEBP", quality=86, method=4)
            return slug, True, f"{trans_pct:.0f}% bg cut", url
        except Exception as e:
            last_err = f"{url[:60]}... -> {e}"
    return slug, False, last_err, ""


def build_contact_sheet(slugs: list[str]) -> None:
    cols = 8
    rows = (len(slugs) + cols - 1) // cols
    cell_w, cell_h = 200, 140
    bg_color = (248, 249, 251, 255)  # #F8F9FB Swiss Daylight Studio
    sheet = Image.new("RGBA", (cols * cell_w, rows * cell_h), bg_color)
    draw = ImageDraw.Draw(sheet)

    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 10)
    except Exception:
        font = ImageFont.load_default()

    for idx, slug in enumerate(slugs):
        r, c = divmod(idx, cols)
        x, y = c * cell_w, r * cell_h
        draw.rectangle([x + 3, y + 3, x + cell_w - 4, y + cell_h - 4], outline=(226, 232, 240, 255), width=1)
        p = OUT_DIR / f"{slug}.webp"
        if p.exists():
            im = Image.open(p).convert("RGBA")
            im.thumbnail((cell_w - 18, cell_h - 32), Image.Resampling.LANCZOS)
            ix = x + (cell_w - im.width) // 2
            iy = y + 8 + (cell_h - 34 - im.height) // 2
            sheet.paste(im, (ix, iy), im)
        else:
            draw.text((x + 12, y + 52), "MISSING", fill=(220, 38, 38, 255), font=font)
        short = slug.replace("new-balance-", "nb-").replace("ortuseight-", "ortus-").replace("910-nineten-", "910-")
        draw.text((x + 8, y + cell_h - 19), short[:28], fill=(17, 19, 24, 255), font=font)

    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)
    sheet.convert("RGB").save(CONTACT_SHEET, "PNG")
    print(f"Contact sheet saved to {CONTACT_SHEET}")


def main() -> int:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    shoes_json = ROOT / "src" / "data" / "categories" / "running" / "shoes.json"
    all_slugs = [s["slug"] for s in json.loads(shoes_json.read_text())]

    ok_count = 0
    failed: list[tuple[str, str]] = []
    tasks = [(slug, SHOE_SOURCES.get(slug, [])) for slug in all_slugs]

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        for slug, ok, info, url in ex.map(process_one, tasks):
            if ok:
                ok_count += 1
                print(f"OK   | {slug:32s} | {info:12s} | {url[:75]}")
            else:
                failed.append((slug, info))
                print(f"FAIL | {slug:32s} | {info}")

    build_contact_sheet(all_slugs)
    print(f"\nDONE: {ok_count}/{len(all_slugs)} transparent WebP cutouts saved.")
    if failed:
        print("Failed:", [s for s, _ in failed])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
