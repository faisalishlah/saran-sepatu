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
        "https://images.stockx.com/images/Puma-Velocity-Nitro-3-Gore-Tex-Black-Fizzy-Apple.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "puma-deviate-nitro-3": [
        "https://images.stockx.com/images/Puma-Deviate-Nitro-3-Black-White.jpg?fit=fill&bg=FFFFFF&w=640&h=420&q=88&trim=color",
    ],
    "puma-fast-r-nitro-elite-3": [
        "https://images.stockx.com/360/Puma-Fast-R-Nitro-Elite-3-Represent-247-Black-Alpine-Snow/Images/Puma-Fast-R-Nitro-Elite-3-Represent-247-Black-Alpine-Snow/Lv2/img01.jpg?w=640&h=420&q=88",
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
        "https://images.stockx.com/360/adidas-Y-3-Takumi-Sen-10-Black-Off-White/Images/adidas-Y-3-Takumi-Sen-10-Black-Off-White/Lv2/img01.jpg?w=640&h=420&q=88",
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
        "https://cdn.shopify.com/s/files/1/0852/5457/0263/files/mills-sepatu-lari-running-shoes-echo-black-white-9702302-9702302_-_black_white.png?v=1789108367",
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


def build_contact_sheet(slugs: list[str], out_path: Path = CONTACT_SHEET) -> None:
    if not slugs:
        return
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
    sheet.convert("RGB").save(out_path, "PNG")
    print(f"Contact sheet saved to {out_path}")


def main() -> int:
    import sys

    force = "--force" in sys.argv
    only_missing = ("--only-missing" in sys.argv) or (not force)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    shoes_json = ROOT / "src" / "data" / "categories" / "running" / "shoes.json"
    all_slugs = [s["slug"] for s in json.loads(shoes_json.read_text())]

    target_slugs = [
        slug for slug in all_slugs
        if not only_missing or not (OUT_DIR / f"{slug}.webp").exists()
    ]

    if only_missing:
        print(f"Skipping {len(all_slugs) - len(target_slugs)} existing cutouts; fetching {len(target_slugs)} missing...")

    ok_count = 0
    failed: list[tuple[str, str]] = []
    tasks = [(slug, SHOE_SOURCES.get(slug, [])) for slug in target_slugs]

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        for slug, ok, info, url in ex.map(process_one, tasks):
            if ok:
                ok_count += 1
                print(f"OK   | {slug:32s} | {info:12s} | {url[:75]}")
            else:
                failed.append((slug, info))
                print(f"FAIL | {slug:32s} | {info}")

    if target_slugs:
        build_contact_sheet(target_slugs, SCRATCH_DIR / "new_shoes_contact_sheet.png")
    build_contact_sheet(all_slugs, CONTACT_SHEET)
    print(f"\nDONE: {ok_count}/{len(target_slugs)} newly fetched cutouts saved ({len(all_slugs)} total in dataset).")
    if failed:
        print("Failed:", [s for s, _ in failed])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
