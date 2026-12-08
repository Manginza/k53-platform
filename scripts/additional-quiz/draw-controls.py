#!/usr/bin/env python3
"""Draw original numbered vehicle-control diagrams.

Numbers sit on the controls. There are no words, so the picture does not
name the answer. The numbering matches the K53 diagram the questions use
(light and heavy: 1 interior mirror, 2 wipers, 3 side mirrors, 4 steering
wheel, 5 indicator, 6 gear lever, 7 parking brake, 8 clutch, 9 foot brake,
10 accelerator, 11 horn; motorcycle: 1 gear lever, 2 clutch, 3 mirrors,
4 front brake, 5 accelerator, 6 indicator, 7 rear brake, 8 handlebars).

Writes SVG and PNG into public/images/additional-quiz/.
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parents[2] / "public" / "images" / "additional-quiz"
FONT_PATH = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_PATH, size)


def badge_svg(x: float, y: float, label: str, r: float = 14) -> str:
    return (
        f'<circle cx="{x}" cy="{y}" r="{r}" fill="#0f172a"/>'
        f'<text x="{x}" y="{y + 5}" text-anchor="middle" fill="#ffffff" '
        f'font-family="DejaVu Sans, sans-serif" font-size="16" font-weight="700">{label}</text>'
    )


def svg_wrap(body: str, w: int, h: int, title: str) -> str:
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">\n'
        f'  <title>{title}</title>\n'
        '  <rect width="100%" height="100%" fill="#ffffff"/>\n'
        f'{body}\n</svg>\n'
    )


def draw_badge(draw: ImageDraw.ImageDraw, x: float, y: float, label: str, r: int = 14) -> None:
    draw.ellipse((x - r, y - r, x + r, y + r), fill="#0f172a")
    f = font(16)
    box = draw.textbbox((0, 0), label, font=f)
    tw, th = box[2] - box[0], box[3] - box[1]
    draw.text((x - tw / 2, y - th / 2 - 1), label, fill="#ffffff", font=f)


def save_pair(name: str, svg: str, image: Image.Image) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{name}.svg").write_text(svg, encoding="utf-8")
    image.save(OUT / f"{name}.png", "PNG", optimize=True)


def light_vehicle() -> None:
    w, h = 720, 480
    body = []
    body.append('<rect x="90" y="78" width="540" height="250" rx="36" fill="#f8fafc" stroke="#1e293b" stroke-width="4"/>')
    body.append('<path d="M140 118 H580" stroke="#94a3b8" stroke-width="10" stroke-linecap="round"/>')
    body.append('<path d="M168 118 q40 28 70 8" fill="none" stroke="#334155" stroke-width="4" stroke-linecap="round"/>')
    body.append('<rect x="318" y="86" width="84" height="18" rx="3" fill="#e2e8f0" stroke="#1e293b" stroke-width="2"/>')
    body.append('<rect x="36" y="168" width="54" height="36" rx="6" fill="#e2e8f0" stroke="#1e293b" stroke-width="3"/>')
    body.append('<rect x="630" y="168" width="54" height="36" rx="6" fill="#e2e8f0" stroke="#1e293b" stroke-width="3"/>')
    body.append('<line x1="90" y1="186" x2="36" y2="186" stroke="#1e293b" stroke-width="4"/>')
    body.append('<line x1="630" y1="186" x2="684" y2="186" stroke="#1e293b" stroke-width="4"/>')
    body.append('<circle cx="520" cy="210" r="62" fill="#ffffff" stroke="#1e293b" stroke-width="8"/>')
    body.append('<circle cx="520" cy="210" r="18" fill="#e2e8f0" stroke="#1e293b" stroke-width="3"/>')
    body.append('<line x1="458" y1="210" x2="430" y2="188" stroke="#1e293b" stroke-width="6" stroke-linecap="round"/>')
    body.append('<rect x="292" y="300" width="28" height="70" rx="8" fill="#cbd5e1" stroke="#1e293b" stroke-width="3"/>')
    body.append('<rect x="286" y="358" width="40" height="14" rx="4" fill="#334155"/>')
    for px in (468, 512, 556):
        body.append(f'<rect x="{px}" y="360" width="28" height="52" rx="8" fill="#cbd5e1" stroke="#1e293b" stroke-width="3"/>')
    badges = [(360, 78, "1"), (214, 150, "2"), (63, 150, "3"), (657, 150, "3"),
              (520, 138, "4"), (424, 168, "5"), (306, 292, "6"), (306, 392, "7"),
              (482, 430, "8"), (526, 430, "9"), (570, 430, "10"), (520, 210, "11")]
    body.extend(badge_svg(x, y, n) for x, y, n in badges)
    svg = svg_wrap("\n  ".join(body), w, h, "Numbered light-vehicle controls")

    im = Image.new("RGB", (w, h), "white")
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((90, 78, 630, 328), radius=36, fill="#f8fafc", outline="#1e293b", width=4)
    d.line((140, 118, 580, 118), fill="#94a3b8", width=10)
    d.arc((168, 110, 250, 160), 200, 20, fill="#334155", width=4)
    d.rounded_rectangle((318, 86, 402, 104), radius=3, fill="#e2e8f0", outline="#1e293b", width=2)
    d.rounded_rectangle((36, 168, 90, 204), radius=6, fill="#e2e8f0", outline="#1e293b", width=3)
    d.rounded_rectangle((630, 168, 684, 204), radius=6, fill="#e2e8f0", outline="#1e293b", width=3)
    d.line((90, 186, 36, 186), fill="#1e293b", width=4)
    d.line((630, 186, 684, 186), fill="#1e293b", width=4)
    d.ellipse((458, 148, 582, 272), fill="#ffffff", outline="#1e293b", width=8)
    d.ellipse((502, 192, 538, 228), fill="#e2e8f0", outline="#1e293b", width=3)
    d.line((458, 210, 430, 188), fill="#1e293b", width=6)
    d.rounded_rectangle((292, 300, 320, 370), radius=8, fill="#cbd5e1", outline="#1e293b", width=3)
    d.rounded_rectangle((286, 358, 326, 372), radius=4, fill="#334155")
    for px in (468, 512, 556):
        d.rounded_rectangle((px, 360, px + 28, 412), radius=8, fill="#cbd5e1", outline="#1e293b", width=3)
    for x, y, n in badges:
        draw_badge(d, x, y, n)
    save_pair("controls-light-vehicle", svg, im)


def heavy_vehicle() -> None:
    w, h = 720, 480
    body = []
    body.append('<rect x="100" y="70" width="520" height="270" rx="18" fill="#f8fafc" stroke="#1e293b" stroke-width="4"/>')
    body.append('<path d="M150 112 H570" stroke="#94a3b8" stroke-width="10" stroke-linecap="round"/>')
    body.append('<path d="M170 112 q36 26 64 6" fill="none" stroke="#334155" stroke-width="4" stroke-linecap="round"/>')
    body.append('<rect x="250" y="150" width="150" height="70" rx="6" fill="#e2e8f0" stroke="#1e293b" stroke-width="3"/>')
    for gx in (262, 300, 338):
        body.append(f'<circle cx="{gx}" cy="184" r="14" fill="#ffffff" stroke="#64748b" stroke-width="2"/>')
    body.append('<rect x="324" y="82" width="72" height="16" rx="3" fill="#e2e8f0" stroke="#1e293b" stroke-width="2"/>')
    body.append('<rect x="28" y="140" width="46" height="78" rx="6" fill="#e2e8f0" stroke="#1e293b" stroke-width="3"/>')
    body.append('<rect x="646" y="140" width="46" height="78" rx="6" fill="#e2e8f0" stroke="#1e293b" stroke-width="3"/>')
    body.append('<line x1="100" y1="178" x2="28" y2="178" stroke="#1e293b" stroke-width="5"/>')
    body.append('<line x1="620" y1="178" x2="692" y2="178" stroke="#1e293b" stroke-width="5"/>')
    body.append('<circle cx="500" cy="220" r="68" fill="#ffffff" stroke="#1e293b" stroke-width="8"/>')
    body.append('<circle cx="500" cy="220" r="18" fill="#e2e8f0" stroke="#1e293b" stroke-width="3"/>')
    body.append('<line x1="432" y1="220" x2="404" y2="196" stroke="#1e293b" stroke-width="6" stroke-linecap="round"/>')
    body.append('<rect x="300" y="300" width="26" height="64" rx="8" fill="#cbd5e1" stroke="#1e293b" stroke-width="3"/>')
    body.append('<rect x="292" y="352" width="42" height="16" rx="4" fill="#334155"/>')
    for px in (446, 492, 538):
        body.append(f'<rect x="{px}" y="356" width="30" height="54" rx="8" fill="#cbd5e1" stroke="#1e293b" stroke-width="3"/>')
    badges = [(360, 70, "1"), (210, 146, "2"), (51, 128, "3"), (669, 128, "3"),
              (500, 142, "4"), (396, 176, "5"), (313, 290, "6"), (313, 390, "7"),
              (461, 428, "8"), (507, 428, "9"), (553, 428, "10"), (500, 220, "11")]
    body.extend(badge_svg(x, y, n) for x, y, n in badges)
    svg = svg_wrap("\n  ".join(body), w, h, "Numbered heavy-vehicle controls")

    im = Image.new("RGB", (w, h), "white")
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((100, 70, 620, 340), radius=18, fill="#f8fafc", outline="#1e293b", width=4)
    d.line((150, 112, 570, 112), fill="#94a3b8", width=10)
    d.arc((170, 104, 246, 150), 200, 20, fill="#334155", width=4)
    d.rounded_rectangle((250, 150, 400, 220), radius=6, fill="#e2e8f0", outline="#1e293b", width=3)
    for gx in (262, 300, 338):
        d.ellipse((gx - 14, 170, gx + 14, 198), fill="#ffffff", outline="#64748b", width=2)
    d.rounded_rectangle((324, 82, 396, 98), radius=3, fill="#e2e8f0", outline="#1e293b", width=2)
    d.rounded_rectangle((28, 140, 74, 218), radius=6, fill="#e2e8f0", outline="#1e293b", width=3)
    d.rounded_rectangle((646, 140, 692, 218), radius=6, fill="#e2e8f0", outline="#1e293b", width=3)
    d.line((100, 178, 28, 178), fill="#1e293b", width=5)
    d.line((620, 178, 692, 178), fill="#1e293b", width=5)
    d.ellipse((432, 152, 568, 288), fill="#ffffff", outline="#1e293b", width=8)
    d.ellipse((482, 202, 518, 238), fill="#e2e8f0", outline="#1e293b", width=3)
    d.line((432, 220, 404, 196), fill="#1e293b", width=6)
    d.rounded_rectangle((300, 300, 326, 364), radius=8, fill="#cbd5e1", outline="#1e293b", width=3)
    d.rounded_rectangle((292, 352, 334, 368), radius=4, fill="#334155")
    for px in (446, 492, 538):
        d.rounded_rectangle((px, 356, px + 30, 410), radius=8, fill="#cbd5e1", outline="#1e293b", width=3)
    for x, y, n in badges:
        draw_badge(d, x, y, n)
    save_pair("controls-heavy-vehicle", svg, im)


def motorcycle() -> None:
    w, h = 720, 520
    body = []
    body.append('<ellipse cx="360" cy="322" rx="110" ry="147" fill="#f8fafc" stroke="#1e293b" stroke-width="4"/>')
    body.append('<rect x="300" y="188" width="120" height="36" rx="8" fill="#e2e8f0" stroke="#1e293b" stroke-width="3"/>')
    body.append('<line x1="150" y1="176" x2="570" y2="176" stroke="#1e293b" stroke-width="10" stroke-linecap="round"/>')
    body.append('<path d="M150 176 q-20 -28 -8 -48" fill="none" stroke="#1e293b" stroke-width="6" stroke-linecap="round"/>')
    body.append('<path d="M570 176 q20 -28 8 -48" fill="none" stroke="#1e293b" stroke-width="6" stroke-linecap="round"/>')
    body.append('<ellipse cx="168" cy="108" rx="22" ry="30" fill="#e2e8f0" stroke="#1e293b" stroke-width="3"/>')
    body.append('<ellipse cx="552" cy="108" rx="22" ry="30" fill="#e2e8f0" stroke="#1e293b" stroke-width="3"/>')
    body.append('<line x1="168" y1="138" x2="210" y2="170" stroke="#1e293b" stroke-width="4"/>')
    body.append('<line x1="552" y1="138" x2="510" y2="170" stroke="#1e293b" stroke-width="4"/>')
    body.append('<circle cx="590" cy="176" r="16" fill="#cbd5e1" stroke="#1e293b" stroke-width="3"/>')
    body.append('<rect x="214" y="186" width="22" height="10" rx="3" fill="#334155"/>')
    body.append('<path d="M230 430 l-36 36" stroke="#1e293b" stroke-width="6" stroke-linecap="round"/>')
    body.append('<path d="M490 430 l36 36" stroke="#1e293b" stroke-width="6" stroke-linecap="round"/>')
    badges = [(214, 470, "1"), (132, 150, "2"), (168, 68, "3"), (552, 68, "3"),
              (590, 120, "4"), (620, 176, "5"), (230, 168, "6"), (540, 470, "7"),
              (360, 150, "8")]
    body.extend(badge_svg(x, y, n) for x, y, n in badges)
    svg = svg_wrap("\n  ".join(body), w, h, "Numbered motorcycle controls")

    im = Image.new("RGB", (w, h), "white")
    d = ImageDraw.Draw(im)
    d.ellipse((250, 175, 470, 470), fill="#f8fafc", outline="#1e293b", width=4)
    d.rounded_rectangle((300, 188, 420, 224), radius=8, fill="#e2e8f0", outline="#1e293b", width=3)
    d.line((150, 176, 570, 176), fill="#1e293b", width=10)
    d.arc((110, 120, 170, 190), 200, 20, fill="#1e293b", width=6)
    d.arc((550, 120, 610, 190), 160, 340, fill="#1e293b", width=6)
    d.ellipse((146, 78, 190, 138), fill="#e2e8f0", outline="#1e293b", width=3)
    d.ellipse((530, 78, 574, 138), fill="#e2e8f0", outline="#1e293b", width=3)
    d.line((168, 138, 210, 170), fill="#1e293b", width=4)
    d.line((552, 138, 510, 170), fill="#1e293b", width=4)
    d.ellipse((574, 160, 606, 192), fill="#cbd5e1", outline="#1e293b", width=3)
    d.rounded_rectangle((214, 186, 236, 196), radius=3, fill="#334155")
    d.line((230, 430, 194, 466), fill="#1e293b", width=6)
    d.line((490, 430, 526, 466), fill="#1e293b", width=6)
    for x, y, n in badges:
        draw_badge(d, x, y, n)
    save_pair("controls-motorcycle", svg, im)


if __name__ == "__main__":
    light_vehicle()
    heavy_vehicle()
    motorcycle()
    print("wrote controls diagrams to", OUT)
