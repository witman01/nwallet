"""Seven n.wallet logo concepts, each plain and with a Christmas cap. Black and white only.
Writes concepts/*.svg and concepts/preview.html. Run: python3 concepts/generate.py"""
from pathlib import Path

OUT = Path(__file__).parent
FONT = "font-family=\"Inter, 'Inter Variable', Helvetica, Arial, sans-serif\" font-weight=\"800\""

def square(fill="#000", stroke=None):
    s = f' stroke="{stroke}" stroke-width="12"' if stroke else ""
    return f'<rect x="6" y="6" width="500" height="500" rx="112" fill="{fill}"{s}/>'

def letter(t, x=256, y=356, size=330, fill="#fff", spacing=-12):
    return f'<text x="{x}" y="{y}" text-anchor="middle" {FONT} font-size="{size}" letter-spacing="{spacing}" fill="{fill}">{t}</text>'

CONCEPTS = {
    "1-classic": ("Classic", "A bold n on black. Simple at every size.",
        square() + letter("n")),
    "2-shackle": ("Shackle", "The n is the shackle of a lock.",
        square() +
        '<path d="M176 268 V214 a80 80 0 0 1 160 0 V268" fill="none" stroke="#fff" stroke-width="46" stroke-linecap="round"/>'
        '<rect x="128" y="262" width="256" height="170" rx="30" fill="#fff"/>'
        '<rect x="242" y="318" width="28" height="62" rx="14" fill="#000"/>'),
    "3-full-stop": ("Full stop", "n. A sentence that ends: no.",
        square() + letter("n", x=226) + '<circle cx="370" cy="330" r="30" fill="#fff"/>'),
    "4-split": ("Split", "Half white, half black: the colours show the lock.",
        '<defs><clipPath id="top4"><rect x="0" y="0" width="512" height="286"/></clipPath>'
        '<clipPath id="bot4"><rect x="0" y="286" width="512" height="226"/></clipPath>'
        '<clipPath id="sq4"><rect x="6" y="6" width="500" height="500" rx="112"/></clipPath></defs>'
        '<g clip-path="url(#sq4)"><rect width="512" height="512" fill="#fff"/><rect y="286" width="512" height="226" fill="#000"/></g>'
        + f'<g clip-path="url(#top4)">{letter("n", fill="#000")}</g><g clip-path="url(#bot4)">{letter("n", fill="#fff")}</g>'
        '<rect x="6" y="6" width="500" height="500" rx="112" fill="none" stroke="#000" stroke-width="12"/>'),
    "5-switch": ("Switch", "A switch turned to locked.",
        square() +
        '<rect x="86" y="176" width="340" height="160" rx="80" fill="none" stroke="#fff" stroke-width="20"/>'
        '<circle cx="346" cy="256" r="62" fill="#fff"/>'
        + letter("n", x=346, y=296, size=120, fill="#000", spacing=0)),
    "6-monogram": ("Monogram", "n and W share one stroke.",
        square() + letter("nW", size=240, y=338, spacing=-22)),
    "7-wallet": ("Wallet", "A wallet with an n for a clasp.",
        '<rect x="6" y="6" width="500" height="500" rx="112" fill="#fff" stroke="#000" stroke-width="12"/>'
        '<rect x="96" y="150" width="320" height="230" rx="36" fill="#000"/>'
        '<path d="M316 214 h100 v102 h-100 a51 51 0 0 1 0 -102z" fill="#fff"/>'
        + letter("n", x=330, y=294, size=110, fill="#000", spacing=0)),
}

# A Santa cap in black and white, sitting on the top-right corner.
CAP = (
    '<g transform="translate(262 -178) rotate(14)">'
    '<path d="M20 190 Q60 40 210 20 Q170 90 196 190 Z" fill="#000" stroke="#fff" stroke-width="14" stroke-linejoin="round"/>'
    '<circle cx="214" cy="24" r="34" fill="#fff" stroke="#000" stroke-width="10"/>'
    '<rect x="-4" y="168" width="236" height="62" rx="31" fill="#fff" stroke="#000" stroke-width="10"/>'
    '</g>'
)

def svg(body, cap=False):
    vb = "-40 -190 660 720" if cap else "0 0 512 512"
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}">{body}{CAP if cap else ""}</svg>'

rows = []
for key, (name, idea, body) in CONCEPTS.items():
    (OUT / f"{key}.svg").write_text(svg(body))
    (OUT / f"{key}-christmas.svg").write_text(svg(body, cap=True))
    word = "n.wallet." if key == "3-full-stop" else "n.wallet"
    rows.append(f"""
    <section>
      <h2>{key.split('-')[0]}. {name}</h2><p>{idea}</p>
      <div class="row">
        <figure><img src="{key}.svg" width="140"><figcaption>Icon</figcaption></figure>
        <figure><img src="{key}-christmas.svg" width="164"><figcaption>Christmas</figcaption></figure>
        <figure class="lock"><img src="{key}.svg" width="56"><span>{word}</span><figcaption>With the name</figcaption></figure>
        <figure class="lock dark"><img src="{key}-christmas.svg" width="64"><span>{word}</span><figcaption>On black</figcaption></figure>
        <figure><img src="{key}.svg" width="32"><img src="{key}.svg" width="16"><figcaption>Browser tab</figcaption></figure>
      </div>
    </section>""")

(OUT / "preview.html").write_text(f"""<!doctype html><meta charset="utf-8"><title>n.wallet logo concepts</title>
<style>
@font-face {{ font-family: 'Inter Variable'; src: url('../../web/node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2') format('woff2'); font-weight: 100 900; }}
body {{ font-family: 'Inter Variable', system-ui; margin: 0; padding: 32px; background: #f5f5f5; color: #000; }}
h1 {{ font-size: 28px; letter-spacing: -0.03em; margin: 0 0 24px; }}
section {{ background: #fff; border: 1px solid #e5e5e5; border-radius: 12px; padding: 20px 24px; margin-bottom: 16px; }}
h2 {{ margin: 0; font-size: 18px; }} section > p {{ margin: 4px 0 12px; color: #6b6b6b; font-size: 14px; }}
.row {{ display: flex; align-items: flex-end; gap: 36px; }}
figure {{ margin: 0; display: grid; justify-items: center; gap: 8px; }}
figure:last-child {{ grid-auto-flow: column; align-items: end; gap: 10px; }}
figure:last-child figcaption {{ grid-row: 2; grid-column: 1 / 3; }}
figcaption {{ font-size: 12px; color: #6b6b6b; }}
.lock {{ grid-template-columns: auto auto; align-items: center; gap: 10px; padding: 12px 16px; border-radius: 12px; }}
.lock span {{ font-weight: 800; font-size: 30px; letter-spacing: -0.04em; }}
.lock figcaption {{ grid-column: 1 / 3; }}
.dark {{ background: #000; color: #fff; }} .dark figcaption {{ color: #e5e5e5; }}
</style>
<h1>n.wallet: 7 logo concepts</h1>
{''.join(rows)}
""")
print("wrote", len(CONCEPTS) * 2, "svgs")
