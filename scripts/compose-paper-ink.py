"""Turn the approved Hero crop and companion brush proof into fixed UI labels."""
from pathlib import Path
from PIL import Image, ImageOps
from sys import argv
import json, math

reference=Image.open(argv[1]).convert("RGB")
proof=Image.open(argv[2]).convert("RGB")
rows={
    "current":proof.crop((118,100,1100,350)),
    "recent":proof.crop((118,365,1100,620)),
    "projects":proof.crop((118,631,1120,883)),
    "boundaries":proof.crop((118,904,1146,1160)),
    "week":reference.crop(tuple(round(x*reference.width/420) for x in (89,224,333,291))),
}
out=Path(__file__).resolve().parents[1]/"src/assets/paper-ink"
out.mkdir(exist_ok=True)
widths={}
for name,im in rows.items():
    gray=ImageOps.grayscale(im)
    alpha=gray.point(lambda v: max(0,min(255,round((245-v)*1.55))))
    core=alpha.point(lambda v: 255 if v>40 else 0).getbbox()
    assert core
    a,b,c,d=core
    alpha=alpha.crop((a-3,b-3,c+3,d+3))
    art_w=math.ceil(alpha.width*74/alpha.height)
    alpha=alpha.resize((art_w,74),Image.Resampling.LANCZOS)
    final=Image.new("RGBA",(art_w+10,100))
    ink=Image.new("RGBA",alpha.size,(62,53,45))
    ink.putalpha(alpha)
    final.alpha_composite(ink,(5,13))
    final.save(out/(name+".webp"),lossless=True,method=6)
    widths[name]=final.width
(out/"widths.json").write_text(json.dumps(widths,separators=(",",":"))+"\n")
