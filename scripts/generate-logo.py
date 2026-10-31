"""Generate site logos from the original SVG. Requires cairosvg and Pillow."""
from io import BytesIO
from pathlib import Path
import xml.etree.ElementTree as ET

import cairosvg
from PIL import Image

BRAND = Path(__file__).resolve().parents[1] / 'public' / 'brand'
source = (BRAND / 'studyportal-source.svg').read_text()
ET.register_namespace('', 'http://www.w3.org/2000/svg')


def svg_variant(color):
    root = ET.fromstring(source)
    # Center the 292 × 243 artwork inside a square with breathing room.
    root.set('viewBox', '-20 -44.5 332 332')
    root.set('width', '332')
    root.set('height', '332')
    for path in root.iter('{http://www.w3.org/2000/svg}path'):
        path.set('fill', color)
    return ET.tostring(root, encoding='unicode') + '\n'


for name, color in [('studyportal.svg', '#000000'), ('studyportal-white.svg', '#ffffff')]:
    (BRAND / name).write_text(svg_variant(color))

# SVG favicons can respond to the browser's color scheme without a background.
favicon = ET.fromstring(svg_variant('#000000'))
style = ET.Element('{http://www.w3.org/2000/svg}style')
style.text = 'path { fill: #000; } @media (prefers-color-scheme: dark) { path { fill: #fff; } }'
favicon.insert(0, style)
(BRAND / 'favicon.svg').write_text(ET.tostring(favicon, encoding='unicode') + '\n')

svg = (BRAND / 'studyportal.svg').read_bytes()
for size in [32, 192, 512]:
    cairosvg.svg2png(bytestring=svg, write_to=str(BRAND / f'studyportal-{size}.png'), output_width=size, output_height=size)

# Browser favicon stays transparent; iOS uses an opaque home-screen icon.
(BRAND / 'favicon-32.png').write_bytes((BRAND / 'studyportal-32.png').read_bytes())
for size, name in [(180, 'apple-touch-icon.png')]:
    png = cairosvg.svg2png(bytestring=svg, output_width=size, output_height=size)
    art = Image.open(BytesIO(png)).convert('RGBA')
    backing = Image.new('RGBA', (size, size), 'white')
    backing.alpha_composite(art)
    backing.convert('RGB').save(BRAND / name)

# Keep the old public URL current for cached pages and external references.
Image.open(BRAND / 'studyportal-512.png').save(BRAND.parent / 'svgs' / 'logo.png')
