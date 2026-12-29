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

import argparse
import concurrent.futures
import io
import json
import ssl
import threading
import urllib.request
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

try:
    import numpy as np
    from scipy import ndimage
    HAS_SCIPY = True
except Exception:
    np = None  # type: ignore[assignment]
    ndimage = None  # type: ignore[assignment]
    HAS_SCIPY = False

try:
    import rembg
    HAS_REMBG = True
except Exception:
    rembg = None  # type: ignore[assignment]
    HAS_REMBG = False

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
    "Accept": "image/webp,image/png,image/jpeg,image/*,*/*;q=0.8",
}

TARGET_W, TARGET_H = 480, 280

# Populate after visual QA if any shoe photo faces left instead of right
FLIP_HORIZONTAL_SLUGS: set[str] = {
    "ortuseight-hyperfuse-2-0",
    "ortuseight-solar",
    "mills-enermax-cushion",
    "ardiles-nfinity-flash",
    "ardiles-nfinity-burst",
    "kanky-story-honjo",
    "ortuseight-hyperdrive-3-0",
    "ardiles-nfinity-sense-pro-2-0",
    "ardiles-nfinity-helios",
    "kanky-solace",
    "league-mask",
    "league-articuno",
    "league-kumo-2",
    "eagle-fury",
    "kanky-story-gozen",
    "kanky-story-honjo-v2",
    "ardiles-trail-gerbera-2-0",
    "ardiles-nfinity-runactive",
    "361-degrees-flame-3-5",
    "361-degrees-popblaze-6-0",
    "361-degrees-eleos",
    "kiprun-jogflow-190-1",
    "anta-pg7-travel-2",
    "anta-c202-7",
    "unerd-beat-flow",
    "unerd-beat-tempo",
    "unerd-montrex",
    "anta-zone-2-90",
    "unerd-sombra",
}

# Per-slug background-removal engine/model overrides when default u2net trims white midsoles or keeps shadows
SLUG_ENGINE_OVERRIDES: dict[str, tuple[str, str]] = {
    "nike-pegasus-plus": ("rembg", "isnet-general-use"),
    "anta-c202-7": ("rembg", "isnet-general-use"),
    "asics-novablast-5": ("rembg", "isnet-general-use"),
    "361-degrees-eleos": ("rembg", "isnet-general-use"),
}

# Verified pure-white studio side-profile product photo URLs (152/152)
# Local: Official Shopify CDNs (910.id, mills.co.id), Kanky CloudFront,
#        Specs official catalog, Topscore, NCR Sport, Sporti, Blibli/Tokopedia
# Global: StockX, Decathlon, Myshopline/Anta, Skechers, Novelship, Aliyuncs/Astec
SHOE_SOURCES: dict[str, list[str]] = {
    # --- LOCAL: Ortuseight (5) ---
    "ortuseight-hyperblast-2-0": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/96/MTA-182255136/brd-19594_ortuseight-sepatu-running-hyperblast-2-0-tosca-ortrange_full01-9cc68d88.jpg",
    ],
    "ortuseight-hyperfuse-2-0": [
        "https://img.ncrsport.com/img/storage/large/11040055-1.jpg",
        "https://img.ncrsport.com/img/storage/large/11040036-1.jpg",
        "https://img.ncrsport.com/img/storage/large/11040035-1.jpg",
        "https://img.ncrsport.com/img/storage/large/11040054-1.jpg",
    ],
    "ortuseight-hypersonic-2-0": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/95/MTA-182255070/brd-19594_ortuseight-sepatu-marathon-running-hypersonic-2-0-white-ortrange_full01-42ccf263.jpg",
    ],
    "ortuseight-solar": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/93/MTA-184254114/brd-19594_full01-e3331db1.webp",
    ],
    "ortuseight-hyperglide-3-0": [
        "https://sporti.id/wp-content/uploads/2024/05/id-11134207-7r98s-lvuc3i373ycs16.jpeg",
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/93/MTA-182253206/brd-19594_ortuseight-sepatu-running-hyperglide-3-1-white-indigo_full01-c7278691.jpg",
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
        "https://cdn.shopify.com/s/files/1/0852/5457/0263/files/9104004_-_white_pine_green_purple-1.png?v=1746435213",
        "https://cdn.shopify.com/s/files/1/0852/5457/0263/files/mills-sepatu-lari-running-shoes-enermax-cushion-m3-olivelimegreenoffwhite-9104202-enermax_cushion_m3-01.png?v=1757407699",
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
        "https://images.stockx.com/360/ASICS-Novablast-5-Black-Blue-Fade/Images/ASICS-Novablast-5-Black-Blue-Fade/Lv2/img01.jpg?w=640&h=420&q=88&dpr=1&updated_at=1761319272",
        "https://images.stockx.com/images/ASICS-Novablast-5-Black-Carrier-Grey.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&dpr=1&trim=color&updated_at=1730261437",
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
    # --- EXPANSION: LOCAL 910 Nineten (+8) ---
    "910-nineten-haze-2-0": [
        "https://cdn.shopify.com/s/files/1/0670/0371/1670/files/01_d1881238-d3be-4689-8526-653a67616eec.jpg?v=1794984166",
    ],
    "910-nineten-haze-veloce": [
        "https://cdn.shopify.com/s/files/1/0670/0371/1670/files/41.png?v=1744259103",
    ],
    "910-nineten-haze-meridian": [
        "https://cdn.shopify.com/s/files/1/0670/0371/1670/files/01_73d8c55c-ddf1-4c2b-89c6-0ce0d512dbf8.jpg?v=1797920041",
    ],
    "910-nineten-haze-tempo-2-0": [
        "https://cdn.shopify.com/s/files/1/0670/0371/1670/files/01_c7504b4e-6dd7-4dd5-a48b-f8e3d505cd57.jpg?v=1793242611",
    ],
    "910-nineten-geist-ekiden-elite-x2": [
        "https://cdn.shopify.com/s/files/1/0670/0371/1670/files/01_d8f4f60a-5048-4b9f-a26d-a3e5c2511ad7.png?v=1795162377",
    ],
    "910-nineten-aurorun-stride": [
        "https://cdn.shopify.com/s/files/1/0670/0371/1670/files/01_0f90ac6a-9a76-493e-a166-8ac98fef25f1.jpg?v=1796096647",
    ],
    "910-nineten-yuza-mars-jezero": [
        "https://cdn.shopify.com/s/files/1/0670/0371/1670/files/01_c80af7f9-27f2-47eb-ba27-d543e5a75d35.jpg?v=1796443856",
    ],
    "910-nineten-haze-strike-pro": [
        "https://cdn.shopify.com/s/files/1/0670/0371/1670/files/1_47f6c233-a8e0-4a9b-9e24-618d209fc890.png?v=1794466335",
    ],
    # --- EXPANSION: LOCAL Mills (+6) ---
    "mills-enerpro-r26": [
        "https://cdn.shopify.com/s/files/1/0852/5457/0263/files/mills-sepatu-lari-running-shoes-enerpro-r26-flashyellowblack-9104603-flash_yellow_black.png?v=1796294147",
    ],
    "mills-enerstrike-zenith-m2": [
        "https://cdn.shopify.com/s/files/1/0852/5457/0263/files/9106906_-_white__off_white__black.png?v=1796182022",
    ],
    "mills-dynaplate-rush-m2": [
        "https://cdn.shopify.com/s/files/1/0852/5457/0263/files/mills-sepatu-lari-running-shoes-dynaplate-rush-m2-off-whiteacid-greenhot-pink-9104905-off_white_acid_green_hot_pink.png?v=1796289786",
    ],
    "mills-treximo-fury": [
        "https://cdn.shopify.com/s/files/1/0852/5457/0263/files/retro_blue_glow_lime_electric_pink_97bb8164-9ca0-4ab1-9c36-b7cb4d32fead.png?v=1794544063",
    ],
    "mills-treximo-wave": [
        "https://cdn.shopify.com/s/files/1/0852/5457/0263/files/9108506_-_white__black__acid_green.png?v=1794455352",
    ],
    "mills-specter-2-0": [
        "https://cdn.shopify.com/s/files/1/0852/5457/0263/files/mills-sepatu-lari-running-shoes-specter-20-all-white-9101506-all_white.png?v=1795229678",
    ],
    # --- EXPANSION: LOCAL Ortuseight (+3) / Specs (+1) / Ardiles (+2) / Kanky (+1) ---
    "ortuseight-hyperblast-2-1": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/97/MTA-182505921/brd-19594_ortuseight-sepatu-running-hyperblast-2-1-sage-green-sand_full01-b2998d7c.jpg",
    ],
    "ortuseight-hyperblast-encore": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/103/MTA-182253199/brd-19594_ortuseight-sepatu-running-hyperblast-encore-sacramento-camo_full01-865440b2.jpg",
    ],
    "ortuseight-hyperdrive-3-0": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/100/MTA-184082715/brd-19594_ortuseight-sepatu-running-hyperdrive-3-0-ortrange-blue_full01-e56a8551.webp",
    ],
    "specs-airglide": [
        "https://www.specs.id/media/catalog/product/s/p/spe1040269_1.jpg",
    ],
    "ardiles-nfinity-sense-pro-2-0": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/98/MTA-180714048/ardiles_ardiles_nfinity_sense_pro_2-0_sepatu_lari_-_white_red_blue_full01_br5we8de.jpg",
    ],
    "ardiles-nfinity-helios": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/98/MTA-180601665/ardiles_ardiles_nfinity_helios_sepatu_lari_-_white_cherry_full01_mxcmlb16.jpg",
    ],
    "kanky-solace": [
        "https://d2kchovjbwl1tk.cloudfront.net/vendor/11367/product/Solace___Beige_a_1754724401325.jpg",
    ],
    # --- EXPANSION: GLOBAL Puma (+4) / On (+3) / Salomon (+2) ---
    "puma-velocity-nitro-3": [
        "https://images.stockx.com/images/Puma-Velocity-Nitro-3-Black-Neon-Citrus.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&dpr=1&trim=color&updated_at=1749673866",
        "https://images.stockx.com/images/Puma-Velocity-Nitro-3-Black-Silver-Womens.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&dpr=1&trim=color&updated_at=1760995770",
    ],
    "puma-deviate-nitro-3": [
        "https://images.stockx.com/images/Puma-Deviate-Nitro-3-Black-White.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "puma-fast-r-nitro-elite-3": [
        "https://images.stockx.com/360/Puma-Fast-R-Nitro-Elite-3-White-Glowing-Red-Mint/Images/Puma-Fast-R-Nitro-Elite-3-White-Glowing-Red-Mint/Lv2/img01.jpg?w=640&h=420&q=88&dpr=1&updated_at=1746123825",
        "https://images.puma.com/image/upload/f_auto,q_auto,b_rgb:fafafa,w_600,h_600/global/312060/11/sv01/fnd/IND/fmt/png/FAST-R-NITRO%E2%84%A2-Elite-3-Men's-Road-Running-Shoes",
    ],
    "puma-foreverrun-nitro": [
        "https://images.stockx.com/images/Puma-ForeverRUN-Nitro-Futrograde-Black.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "on-cloudmonster-2": [
        "https://images.stockx.com/images/On-Running-Cloudmonster-2-White-Flame.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "on-cloudsurfer-2": [
        "https://images.stockx.com/images/On-Running-Cloudsurfer-2-Ivory.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "on-cloudboom-strike": [
        "https://images.stockx.com/images/On-Running-Cloudboom-Strike-White-Horizon.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "salomon-ultra-glide-3": [
        "https://images.stockx.com/images/Salomon-Ultra-Glide-3-Black-White-Black.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "salomon-xt-6": [
        "https://images.stockx.com/images/Salomon-XT-6-Gore-Tex-Black-Silver-Product.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    # --- EXPANSION: GLOBAL Nike/Adidas/ASICS/Hoka/NB/Saucony/Brooks/Mizuno (+19) ---
    "nike-pegasus-plus": [
        "https://images.stockx.com/images/Nike-Pegasus-Plus-White-Red.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "nike-structure-25": [
        "https://images.stockx.com/360/Nike-Air-Zoom-Structure-25-White-Black-Sail-Photo-Blue/Images/Nike-Air-Zoom-Structure-25-White-Black-Sail-Photo-Blue/Lv2/img01.jpg?w=640&h=420&q=88",
        "https://images.stockx.com/images/Nike-Structure-25-White-Speed-Yellow-Speed-Red-Black.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "nike-winflo-11": [
        "https://images.stockx.com/images/Nike-Winflo-11-Black-White.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "nike-zegama-2": [
        "https://images.stockx.com/images/Nike-ZoomX-Zegama-Trail-2-Pure-Platinum-Football-Grey-Pink-Foam-White.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "adidas-adizero-adios-pro-3": [
        "https://images.stockx.com/images/adidas-Adios-Pro-3-Cloud-White.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "adidas-adizero-takumi-sen-10": [
        "https://images.stockx.com/360/adidas-Adizero-Takumi-Sen-10-Black-Spark/Images/adidas-Adizero-Takumi-Sen-10-Black-Spark/Lv2/img01.jpg?w=640&h=420&q=88&dpr=1&updated_at=1733495220",
        "https://images.stockx.com/images/adidas-Adizero-Takumi-Sen-10-Core-Black-Cloud-White-Grey-Five.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&dpr=1&trim=color&updated_at=1746650559",
    ],
    "adidas-supernova-prima-2": [
        "https://images.stockx.com/images/adidas-Supernova-Prima-2-Core-Black-Cloud-White-Pure-Teal.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "asics-gel-cumulus-27": [
        "https://images.stockx.com/images/ASICS-Gel-Cumulus-27-White-Lake-Grey.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "asics-gt-2000-13": [
        "https://images.stockx.com/images/ASICS-GT-2000-13-ASICS-Track-Club-Seal-Grey.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "asics-metaspeed-edge-paris": [
        "https://images.stockx.com/360/ASICS-Metaspeed-Edge-Paris-Sunrise-Red/Images/ASICS-Metaspeed-Edge-Paris-Sunrise-Red/Lv2/img01.jpg?w=640&h=420&q=88",
    ],
    "hoka-mach-x-2": [
        "https://images.stockx.com/images/Hoka-One-One-Mach-X-2-Skyward-Blue-Electric-Cobalt.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "hoka-cielo-x1-2-0": [
        "https://images.stockx.com/images/Hoka-One-One-Cielo-X1-20-Lava.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "hoka-rincon-4": [
        "https://images.stockx.com/images/Hoka-One-One-Rincon-4-Black-White.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "new-balance-more-v5": [
        "https://images.stockx.com/images/New-Balance-Fresh-Foam-X-More-v5-White-Sea-Salt-Light-Gold-Metallic-Womens-v2.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "new-balance-sc-trainer-v3": [
        "https://images.stockx.com/images/New-Balance-FuelCell-SuperComp-Trainer-v3-Black-Bleached-Lime-Glo.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "saucony-endorphin-pro-4": [
        "https://images.stockx.com/images/Saucony-Endorphin-Pro-4-White-Mutant.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "saucony-triumph-22": [
        "https://images.stockx.com/images/Saucony-Triumph-22-White-Black.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "brooks-ghost-16": [
        "https://images.stockx.com/images/Brooks-Ghost-16-White-Peacoat-Orange.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "mizuno-wave-rider-28": [
        "https://images.stockx.com/images/Mizuno-Wave-Rider-28-White-Estate-Blue.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    # --- EXPANSION: BUDGET & LOCAL TRAIL (+20 -> 125 total) ---
    "league-mask": [
        "https://cdn.shopify.com/s/files/1/0805/2362/4662/files/88-mask---1024123224-0.jpg?v=1779019477",
        "https://cdn.shopify.com/s/files/1/0805/2362/4662/files/825-mask---1024123022-0.jpg?v=1778905479",
    ],
    "league-articuno": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/102/MTA-181636076/brd-44261_league-sepatu-lari-uniseks-articuno-u-1020424746n_full01-bf21005b.jpg",
    ],
    "league-kumo-2": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/96/MTA-184108532/br-m036969-01882_league-sepatu-running-men-kumo-2-m-1020326021n_full01-1a21a869.webp",
    ],
    "eagle-fury": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/108/MTA-180372869/eagle_eagle_fury_furi_sepatu_lari_pria_olahraga_running_shoes_unisex_full01_kan3x64t.jpg",
    ],
    "spotec-lauren": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/96/MTA-184023805/spotec_spotec-lauren-lace-putih-sepatu-olahraga-sepatu-running-wanita_full02.webp",
    ],
    "spotec-venture": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/99/MTA-184023791/spotec_spotec-venture-putih-merah-sepatu-olahraga-sepatu-running-pria-wanita_full02.webp",
    ],
    "mills-treximo-saga-v2": [
        "https://cdn.shopify.com/s/files/1/0852/5457/0263/files/9101209_-_red_fiesta_black_neon_white.png?v=1795515742",
    ],
    "mills-enermax-nanoknit": [
        "https://cdn.shopify.com/s/files/1/0852/5457/0263/files/9103107_-_white_green_turquoise_70d16ac2-1fcb-403d-abde-3cc6faa0f7ef.png?v=1727770387",
    ],
    "mills-echo": [
        "https://cdn.shopify.com/s/files/1/0852/5457/0263/files/6c78e312efb944ebb2c2f8f5e13620a9_tplv-o3syd03w52-origin-jpeg.jpg?v=1789370468",
        "https://cdn.shopify.com/s/files/1/0852/5457/0263/files/mills-sepatu-lari-running-shoes-echo-triple-black-9702304-9702304_-_tripple_black-1.png?v=1789370470",
    ],
    "mills-enermax-stream": [
        "https://cdn.shopify.com/s/files/1/0852/5457/0263/files/BLACK_MAGENTA_WHITE-6.jpg?v=1720260343",
    ],
    "mills-treximo-vision": [
        "https://cdn.shopify.com/s/files/1/0852/5457/0263/files/5307-9103405_-_black_dkgrey_white.png?v=1794904962",
    ],
    "mills-treximo-axelo": [
        "https://cdn.shopify.com/s/files/1/0852/5457/0263/files/9109201_-_white___java_cyan___fresh_orange_c2253610-aca2-4008-86df-227fb61ec923.png?v=1796899875",
    ],
    "910-nineten-yuza": [
        "https://cdn.shopify.com/s/files/1/0670/0371/1670/files/27_31b2422a-7666-4dcf-bbd7-d11d330263fe.png?v=1731613182",
    ],
    "910-nineten-yuza-matterhorn-2-0": [
        "https://cdn.shopify.com/s/files/1/0670/0371/1670/files/01_c685e7cb-a81c-441d-b8ca-3b7b8d7f20da.jpg?v=1797844750",
        "https://cdn.shopify.com/s/files/1/0670/0371/1670/files/15-2_9f1af076-c0bc-4196-b288-16d964312f56.png?v=1731613184",
    ],
    "910-nineten-haze-eternal": [
        "https://cdn.shopify.com/s/files/1/0670/0371/1670/files/HAZE_ETERNAL-BLACK-DARK_GRAY_1.jpg?v=1766483372",
    ],
    "kanky-story-gozen": [
        "https://d2kchovjbwl1tk.cloudfront.net/vendor/11367/product/Gozen___Black_M_Blue_a_1754722611153.jpg",
    ],
    "kanky-story-honjo-v2": [
        "https://d2kchovjbwl1tk.cloudfront.net/vendor/11367/product/HONJO_V2_WEB___Black_Blue_a_1771478135669.jpg",
        "https://d2kchovjbwl1tk.cloudfront.net/vendor/11367/product/HONJO_V2_WEB___Black_Blue_a_1771478135669_resized512-jpg.webp",
    ],
    "ardiles-trail-gerbera-2-0": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/90/MTA-181153600/ardiles_ardiles_trail_gerbera_2-0_sepatu_lari_-_coffee_full01_g6qn019t.jpg",
    ],
    "ardiles-nfinity-runactive": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/110/MTA-180884755/ardiles_ardiles_nfinity_runactive_sepatu_lari_-_green_yellow_full01_g3hlqtm8.jpg",
    ],
    "ortuseight-sierra": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/103/MTA-182255179/brd-19594_ortuseight-sepatu-trail-running-sierra-smoke-green-mustard_full01-64c02320.jpg",
    ],
    # --- EXPANSION: 27 MISSING SHOES -> 152 TOTAL ---
    # Tier 1 (4)
    "kanky-story-nobeta": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/MTA-184621649/kanky_full01_tdc7l3t3.webp",
        "https://cdn.topscore.id/uploads/kanky_story_nobeta_all_black_177.jpg",
        "https://images.tokopedia.net/img/cache/700/aphluv/1997/1/1/40620ad571e24e22bb0fda4ab27cd30c~.jpeg.webp",
    ],
    "anta-zone-2-90": [
        "https://img.myshopline.com/image/store/1754635901509/bd-112625579-7-01-5.jpg?w=800&h=800",
        "https://anta.com/cdn/shop/files/ANTA-ZONE-2-90-Media-White-1.jpg?v=1786691132&width=2000",
        "https://down-id.img.susercontent.com/file/id-11134207-81ztl-ms84vg6qjsau18",
    ],
    "unerd-beat-flow": [
        "https://cdn.topscore.id/uploads/unerd_beat_flow_dark_moon_607.webp",
        "https://cdn.topscore.id/uploads/unerd_beat_flow_cosmic_blue_673.webp",
        "https://cdn.topscore.id/uploads/unerd_beat_flow_orbital_mint_165.webp",
    ],
    "unerd-sombra": [
        "https://cdn.topscore.id/uploads/1721879142.jpg",
        "https://api-hevn.topscore.id/uploads/1721879142.jpg",
    ],
    # Tier 2 (6)
    "anta-pg7-travel-2": [
        "https://img.myshopline.com/image/store/1754635901509/122435519-3-1-2.jpg?w=800&h=800",
        "https://img.myshopline.com/image/store/1754635901509/bd-122615546-3-01.jpg?w=800&h=800",
    ],
    "kiprun-kd900x-2": [
        "https://contents.mediadecathlon.com/p2735110/k$435f5853511edfb1ffc1a6881ea1eb1c/sepatu-lari-pria-kiprun-kd900x-2-ungu-hijau-muda-kiprun-8915926.jpg?f=1920x0&format=auto",
    ],
    "361-degrees-flame-3-5": [
        "https://images.tokopedia.net/img/cache/700/aphluv/1997/1/1/5be22033e8aa45468f75147931eaa7cc~.jpeg.webp",
        "https://361sport.com/cdn/shop/files/672642221-26_1.jpg?v=1790229640&width=400",
    ],
    "unerd-beat-tempo": [
        "https://cdn.topscore.id/uploads/unerd_beat_tempo_eclipse_black_878.jpg",
        "https://cdn.topscore.id/uploads/unerd_beat_tempo_star_amber_983.jpg",
    ],
    "anta-c202-7": [
        "https://img.myshopline.com/image/store/1754635901509/bd-112635575-2-01.jpg?w=800&h=800",
        "https://down-id.img.susercontent.com/file/id-11134207-8224o-mj3v0tlqwuf480",
    ],
    "skechers-max-cushioning-elite-2-0": [
        "https://www.skechers.id/cdn/shop/files/0888-SKE129400BKW-1.jpg?v=1776235867&width=533",
    ],
    # Tier 3-4 (17)
    "910-nineten-fuuto-revenge": [
        "https://910.id/cdn/shop/files/2_b56c157c-67cd-4931-8eb8-aafc2081321f.png?v=1740908668&width=1946",
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/113/MTA-176736578/910_nineten_910_nineten_fuuto_revenge_triple-black_full01_rrp01mh8.jpg",
    ],
    "kiprun-kipride-max": [
        "https://contents.mediadecathlon.com/p3038885/k$34276b0cefbbfaa32df392b1cc5350d6/men-s-road-running-shoes-kiprun-kipride-max-grey-and-orange-kiprun-8940008.jpg?f=1920x0&format=auto",
    ],
    "kiprun-ks900-2": [
        "https://contents.mediadecathlon.com/p2819703/k$4793cdba75bf45921fdb1947439f7c67/sepatu-lari-wanita-kiprun-ks900-2-kuning-kiprun-8916973.jpg?f=1920x0&format=auto",
    ],
    "kiprun-jogflow-190-1": [
        "https://contents.mediadecathlon.com/p2636579/7b99e0d9a476d9c247a1eb0938f64728/p2636579.jpg",
        "https://contents.mediadecathlon.com/p2819190/4c689ea7679c2eaa03c610b3e2374416/p2819190.jpg",
    ],
    "brodo-active-venturi": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/107/MTA-181861739/brd-44261_brodo-active-venturi-navy-magenta_full01-419d199f.jpg",
    ],
    "brodo-active-inizio": [
        "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full/catalog-image/94/MTA-180540551/brodo_brodo_-_running_shoes_active_inizio_arctic_wolf_white_full01_8s5l83m.jpg",
    ],
    "361-degrees-popblaze-6-0": [
        "https://images.tokopedia.net/img/cache/700/aphluv/1997/1/1/eb09001eba834078877e798263630830~.jpeg.webp",
    ],
    "361-degrees-eleos": [
        "https://cdn11.bigcommerce.com/s-eeul26hjka/images/stencil/1280x1280/products/5891/160829/media__90067.1765190586.jpg?c=1&imbypass=on",
        "https://i.ebayimg.com/images/g/duEAAOSwcAhnbFcg/s-l1200.jpg",
    ],
    "reebok-floatzig-1": [
        "https://images.stockx.com/images/Reebok-FloatZig-1-Black-Grey-Red.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&dpr=1&trim=color&updated_at=1780030878",
    ],
    "reebok-floatride-energy-5": [
        "https://images.novelship.com/product/_women___reebok_floatride_energy_5__black_pure_gre_0_72995.png?fit=fill&bg=FFFFFF&trim=color&q=75&w=1200&h=1200&pad=80&fm=webp&auto=compress",
        "https://cdn-images.farfetch-contents.com/27/82/44/37/27824437_62190729_600.jpg",
        "https://i.ebayimg.com/images/g/htsAAeSwAT5pRBJb/s-l1200.png",
    ],
    "skechers-go-run-ride-11": [
        "https://images.skechers.com/image;width=1120,format=auto/246079_GYBK_HERO_LG",
        "https://images.skechers.com/image;width=1120,format=auto/246079_BLU_HERO_LG",
        "https://images.skechers.com/image;width=1120,format=auto/246079_LTBL_HERO_LG",
    ],
    "skechers-go-run-max-road-6": [
        "https://images.skechers.com/image;width=1120,format=auto/246078_LTBL_HERO_LG",
        "https://images.skechers.com/image;width=1120,format=auto/246078_LMBL_HERO_LG",
        "https://images.skechers.com/image;width=1120,format=auto/246078_GRY_HERO_LG",
    ],
    "under-armour-infinite-elite-2": [
        "https://images.stockx.com/images/Under-Armour-Infinite-Elite-2-Black-Anthracite-White.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&dpr=1&trim=color&updated_at=1777124137",
    ],
    "under-armour-velociti-elite-2": [
        "https://images.stockx.com/images/Under-Armour-Velocity-Elite-2-White-Ares-Red-Black.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&dpr=1&trim=color&updated_at=1777124143",
    ],
    "unerd-montrex": [
        "https://cdn.topscore.id/uploads/1790060191513-56394-UNERD_MONTREX_TERRA__D186_1.webp",
    ],
    "astec-monza": [
        "https://bb-scm-prod-pim.oss-ap-southeast-5.aliyuncs.com/products/4d7bd81e10255abb8e20b820dc4c6dee/helix/01-ASTEC-F34RUASCA-ASCFWM5WR7DG-Grey.jpg?x-oss-process=image/format,webp",
    ],
    "astec-nucleon": [
        "https://bb-scm-prod-pim.oss-ap-southeast-5.aliyuncs.com/products/f7fd5bb02c5437849a9ac9f8c166d74e/helix/01-ASTEC-F34RUASCA-ASCFWM6SR3BL-Black.jpg?x-oss-process=image/format,webp",
    ],
}


_REMBG_LOCK = threading.Lock()
_REMBG_SESSION = None
_REMBG_MODEL_NAME = ""


def get_rembg_session(model_name: str):
    global _REMBG_SESSION, _REMBG_MODEL_NAME
    if _REMBG_SESSION is None or _REMBG_MODEL_NAME != model_name:
        _REMBG_SESSION = rembg.new_session(model_name)
        _REMBG_MODEL_NAME = model_name
    return _REMBG_SESSION


def download_bytes(url: str) -> bytes:
    ctx = ssl.create_default_context()
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=25, context=ctx) as r:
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
    if sum(1 for a in samples if a < 20) < 4:
        return False
    # Verify interior isn't completely empty
    hist = alpha.histogram()
    opaque = sum(hist[200:])
    return opaque > (w * h * 0.05)


def is_backdrop(r: int, g: int, b: int) -> bool:
    mx = max(r, g, b)
    mn = min(r, g, b)
    return r >= 232 and g >= 232 and b >= 232 and (mx - mn) <= 18


def resize_for_processing(img: Image.Image, max_dim: int = 900) -> Image.Image:
    w, h = img.size
    if max(w, h) > max_dim:
        scale = max_dim / max(w, h)
        return img.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.Resampling.LANCZOS)
    return img


def composite_on_white(img: Image.Image) -> Image.Image:
    rgba = img.convert("RGBA")
    bg = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
    return Image.alpha_composite(bg, rgba).convert("RGB")


def internal_hole_fill(cut_rgba: Image.Image, src_rgb: Image.Image, max_hole_ratio: float = 0.12) -> Image.Image:
    """Fill enclosed transparent cavities inside the shoe silhouette from src_rgb."""
    if not HAS_SCIPY:
        return cut_rgba
    arr = np.array(cut_rgba)
    src = np.array(src_rgb.convert("RGB"))
    fg = arr[:, :, 3] > 32
    fg_count = int(fg.sum())
    if fg_count < 200:
        return cut_rgba
    filled = ndimage.binary_fill_holes(fg)
    holes = filled & ~fg
    if not holes.any():
        return cut_rgba
    labeled, num = ndimage.label(holes)
    max_hole_px = max(1200, int(fg_count * max_hole_ratio))
    restore = np.zeros_like(fg, dtype=bool)
    for comp_id in range(1, num + 1):
        comp = labeled == comp_id
        sz = int(comp.sum())
        if sz <= max_hole_px:
            # Avoid filling large dark/pure-bg arch cavities; restore white/neutral/shoe interiors
            restore |= comp
    if restore.any():
        arr[restore, :3] = src[restore]
        arr[restore, 3] = 255
    return Image.fromarray(arr, mode="RGBA")


def remove_bg_rembg(img: Image.Image, model_name: str = "u2net", preserve_alpha: bool = True) -> Image.Image:
    img = ImageOps.exif_transpose(img).convert("RGBA")
    if preserve_alpha and has_real_transparency(img):
        return resize_for_processing(img, 900)

    img = resize_for_processing(img, 900)
    src_rgb = composite_on_white(img)

    # Pad briefly with white so shoes touching source edges still segment cleanly
    pad = 12
    padded = Image.new("RGB", (src_rgb.width + pad * 2, src_rgb.height + pad * 2), (255, 255, 255))
    padded.paste(src_rgb, (pad, pad))

    with _REMBG_LOCK:
        session = get_rembg_session(model_name)
        out_padded = rembg.remove(padded, session=session, post_process_mask=True)

    out = out_padded.convert("RGBA").crop((pad, pad, pad + src_rgb.width, pad + src_rgb.height))

    if HAS_SCIPY:
        arr = np.array(out)
        # Hard-zero faint studio shadows so corners are strictly transparent
        arr[arr[:, :, 3] < 24, 3] = 0
        # Restore true crisp RGB from source inside confident foreground pixels
        # (prevents color desaturation/bleed on white midsoles)
        src_arr = np.array(src_rgb)
        strong = arr[:, :, 3] >= 220
        arr[strong, :3] = src_arr[strong]
        arr[strong, 3] = 255
        out = Image.fromarray(arr, mode="RGBA")
        out = internal_hole_fill(out, src_rgb)

    return out


def remove_bg_floodfill(img: Image.Image, preserve_alpha: bool = True) -> Image.Image:
    """Border-seeded BFS flood-fill so white midsoles/uppers stay untouched."""
    img = ImageOps.exif_transpose(img).convert("RGBA")
    if preserve_alpha and has_real_transparency(img):
        return resize_for_processing(img, 900)

    img = resize_for_processing(img, 900)
    src_rgb = composite_on_white(img)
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

    out = internal_hole_fill(out, src_rgb)
    return out


def strip_floating_components(img: Image.Image) -> Image.Image:
    """
    Keep the largest foreground component plus any genuine lower sole pieces
    sitting inside its horizontal span (size >= 1.5% of main), while removing
    floating corner brand logos, text watermarks, and specks.
    """
    w, h = img.size
    if HAS_SCIPY:
        arr = np.array(img)
        fg = arr[:, :, 3] > 20
        labeled, num = ndimage.label(fg)
        if num <= 1:
            return img
        sizes = np.bincount(labeled.ravel())
        sizes[0] = 0
        main_id = int(sizes.argmax())
        main_sz = int(sizes[main_id])
        objs = ndimage.find_objects(labeled)
        my_sl, mx_sl = objs[main_id - 1]
        my0, my1 = my_sl.start, my_sl.stop
        mx0, mx1 = mx_sl.start, mx_sl.stop
        main_h = max(1, my1 - my0)

        keep = np.zeros(num + 1, dtype=bool)
        keep[main_id] = True
        for cid in range(1, num + 1):
            if cid == main_id:
                continue
            sz = int(sizes[cid])
            if sz >= main_sz * 0.08:
                keep[cid] = True
            elif sz >= main_sz * 0.015:
                cy_sl, cx_sl = objs[cid - 1]
                cx = (cx_sl.start + cx_sl.stop) / 2.0
                cy = (cy_sl.start + cy_sl.stop) / 2.0
                # Retain separated outsole lugs in the lower 35% of the shoe span
                if mx0 <= cx <= mx1 and cy >= my0 + main_h * 0.65 and cy <= my1 + main_h * 0.08:
                    keep[cid] = True
        drop = (labeled > 0) & ~keep[labeled]
        arr[drop, 3] = 0
        return Image.fromarray(arr, mode="RGBA")

    px = img.load()
    labels = [-1] * (w * h)
    sizes_list: list[int] = []
    bboxes: list[tuple[int, int, int, int]] = []
    q: deque[tuple[int, int]] = deque()

    for y in range(h):
        row = y * w
        for x in range(w):
            idx = row + x
            if labels[idx] == -1 and px[x, y][3] > 20:
                comp_id = len(sizes_list)
                labels[idx] = comp_id
                count = 1
                x0 = x1 = x
                y0 = y1 = y
                q.append((x, y))
                while q:
                    cx, cy = q.popleft()
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < w and 0 <= ny < h:
                            nidx = ny * w + nx
                            if labels[nidx] == -1 and px[nx, ny][3] > 20:
                                labels[nidx] = comp_id
                                count += 1
                                if nx < x0:
                                    x0 = nx
                                if nx > x1:
                                    x1 = nx
                                if ny < y0:
                                    y0 = ny
                                if ny > y1:
                                    y1 = ny
                                q.append((nx, ny))
                sizes_list.append(count)
                bboxes.append((x0, y0, x1, y1))

    if not sizes_list:
        return img

    max_idx = max(range(len(sizes_list)), key=lambda i: sizes_list[i])
    max_size = sizes_list[max_idx]
    mx0, my0, mx1, my1 = bboxes[max_idx]
    main_h = max(1, my1 - my0)
    keep_list = [False] * len(sizes_list)
    for i, s in enumerate(sizes_list):
        if i == max_idx or s >= max_size * 0.08:
            keep_list[i] = True
        elif s >= max_size * 0.015:
            x0, y0, x1, y1 = bboxes[i]
            cx, cy = (x0 + x1) / 2.0, (y0 + y1) / 2.0
            if mx0 <= cx <= mx1 and cy >= my0 + main_h * 0.65 and cy <= my1 + main_h * 0.08:
                keep_list[i] = True

    out = img.copy()
    opx = out.load()
    for y in range(h):
        row = y * w
        for x in range(w):
            lbl = labels[row + x]
            if lbl != -1 and not keep_list[lbl]:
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


def process_one(
    item: tuple[str, list[str]],
    bg_engine: str = "auto",
    model_name: str = "u2net",
    re_cut_transparent: bool = False,
) -> tuple[str, bool, str, str]:
    slug, urls = item
    eff_engine = bg_engine
    eff_model = model_name
    if bg_engine == "auto" and slug in SLUG_ENGINE_OVERRIDES:
        eff_engine, eff_model = SLUG_ENGINE_OVERRIDES[slug]
    use_rembg = (eff_engine == "rembg") or (eff_engine == "auto" and HAS_REMBG)
    last_err = ""
    for url in urls:
        try:
            raw = download_bytes(url)
            img = Image.open(io.BytesIO(raw))
            if img.width < 120 or img.height < 120:
                last_err = f"too small ({img.size})"
                continue
            preserve_alpha = not re_cut_transparent
            if use_rembg:
                cut = remove_bg_rembg(img, model_name=eff_model, preserve_alpha=preserve_alpha)
                engine_tag = f"rembg:{eff_model}"
            else:
                cut = remove_bg_floodfill(img, preserve_alpha=preserve_alpha)
                engine_tag = "floodfill"
            cut = strip_floating_components(cut)
            if slug in FLIP_HORIZONTAL_SLUGS:
                cut = ImageOps.mirror(cut)
            alpha = cut.getchannel("A")
            hist = alpha.histogram()
            total = cut.width * cut.height
            trans_pct = (hist[0] / total) * 100.0
            final = autocrop_and_fit(cut)
            out_path = OUT_DIR / f"{slug}.webp"
            final.save(out_path, "WEBP", quality=86, method=4)
            size_kb = out_path.stat().st_size / 1024
            return slug, True, f"{trans_pct:.0f}% bg | {size_kb:.1f}KB | {engine_tag}", url
        except Exception as e:
            last_err = f"{url[:65]}... -> {e}"
    return slug, False, last_err, ""


def draw_checkerboard(w: int, h: int, sq: int = 10) -> Image.Image:
    light = (229, 231, 235, 255)  # #E5E7EB
    dark = (209, 213, 219, 255)   # #D1D5DB
    cb = Image.new("RGBA", (w, h), light)
    draw = ImageDraw.Draw(cb)
    for y in range(0, h, sq):
        for x in range(0, w, sq):
            if ((x // sq) + (y // sq)) % 2 == 1:
                draw.rectangle([x, y, x + sq - 1, y + sq - 1], fill=dark)
    return cb


def build_contact_sheet(slugs: list[str], out_path: Path = CONTACT_SHEET, cols: int = 7) -> None:
    if not slugs:
        return
    rows = (len(slugs) + cols - 1) // cols
    cell_w, cell_h = 210, 148
    sheet = Image.new("RGBA", (cols * cell_w, rows * cell_h), (248, 249, 251, 255))
    draw = ImageDraw.Draw(sheet)
    cell_cb = draw_checkerboard(cell_w - 8, cell_h - 28, sq=10)

    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 10)
    except Exception:
        font = ImageFont.load_default()

    for idx, slug in enumerate(slugs):
        r, c = divmod(idx, cols)
        x, y = c * cell_w, r * cell_h
        sheet.paste(cell_cb, (x + 4, y + 4))
        draw.rectangle([x + 3, y + 3, x + cell_w - 4, y + cell_h - 24], outline=(148, 163, 184, 255), width=1)
        p = OUT_DIR / f"{slug}.webp"
        if p.exists():
            im = Image.open(p).convert("RGBA")
            im.thumbnail((cell_w - 18, cell_h - 36), Image.Resampling.LANCZOS)
            ix = x + (cell_w - im.width) // 2
            iy = y + 6 + (cell_h - 32 - im.height) // 2
            sheet.paste(im, (ix, iy), im)
        else:
            draw.text((x + 12, y + 52), "MISSING", fill=(220, 38, 38, 255), font=font)
        short = slug.replace("new-balance-", "nb-").replace("ortuseight-", "ortus-").replace("910-nineten-", "910-")
        draw.text((x + 6, y + cell_h - 18), short[:30], fill=(17, 19, 24, 255), font=font)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.convert("RGB").save(out_path, "PNG")
    print(f"Contact sheet saved to {out_path}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Fetch and cut running shoe product photos.")
    parser.add_argument("--force", action="store_true", help="Re-process all shoes.")
    parser.add_argument("--only-missing", action="store_true", help="Only process missing shoes.")
    parser.add_argument("--slugs", type=str, default="", help="Comma-separated list of slugs to process (overwrites).")
    parser.add_argument("--bg-engine", choices=["auto", "rembg", "floodfill"], default="auto")
    parser.add_argument("--model", type=str, default="u2net", help="rembg model name.")
    parser.add_argument("--re-cut-transparent", action="store_true", help="Force re-cut even if source has alpha.")
    parser.add_argument("--contact-sheet", type=str, default="", help="Optional path for contact sheet of processed slugs.")
    args = parser.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    shoes_json = ROOT / "src" / "data" / "categories" / "running" / "shoes.json"
    all_slugs = [s["slug"] for s in json.loads(shoes_json.read_text())]

    if args.slugs:
        requested = [s.strip() for s in args.slugs.split(",") if s.strip()]
        unknown = [s for s in requested if s not in all_slugs]
        if unknown:
            print(f"WARNING: Unknown slugs not in shoes.json: {unknown}")
        target_slugs = [s for s in requested if s in all_slugs]
    elif args.force:
        target_slugs = all_slugs
    else:
        target_slugs = [slug for slug in all_slugs if not (OUT_DIR / f"{slug}.webp").exists()]
        print(f"Skipping {len(all_slugs) - len(target_slugs)} existing cutouts; fetching {len(target_slugs)} missing...")

    if not target_slugs:
        print("Nothing to process.")
        return 0

    engine_info = f"{args.bg_engine} (HAS_REMBG={HAS_REMBG}, HAS_SCIPY={HAS_SCIPY}, model={args.model})"
    print(f"Processing {len(target_slugs)} shoes with {engine_info}...")

    ok_count = 0
    failed: list[tuple[str, str]] = []
    tasks = [(slug, SHOE_SOURCES.get(slug, [])) for slug in target_slugs]

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        futs = [
            ex.submit(process_one, t, args.bg_engine, args.model, args.re_cut_transparent)
            for t in tasks
        ]
        for fut in futs:
            slug, ok, info, url = fut.result()
            if ok:
                ok_count += 1
                print(f"OK   | {slug:34s} | {info:26s} | {url[:68]}")
            else:
                failed.append((slug, info))
                print(f"FAIL | {slug:34s} | {info}")

    if args.contact_sheet:
        build_contact_sheet(target_slugs, Path(args.contact_sheet))
    elif target_slugs:
        build_contact_sheet(target_slugs, SCRATCH_DIR / "new_shoes_contact_sheet.png")
    print(f"\nDONE: {ok_count}/{len(target_slugs)} cutouts saved ({len(all_slugs)} total in dataset).")
    if failed:
        print("Failed:", [s for s, _ in failed])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
