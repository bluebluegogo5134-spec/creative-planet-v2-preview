"""Compose approved Hero lettering and its companion glyphs into five fixed labels.

Usage: python scripts/compose-hero-logbook.py APPROVED_ASSET_DIR COMPANION_SHEET
The companion sheet is source artwork, not a font or a design screenshot.
"""
from pathlib import Path
from sys import argv
from PIL import Image, ImageOps
import json

root = Path(argv[1])
companion = Path(argv[2])
# Requested crops expressed against the atlas proof sizes. Trim transparent edges below.
approved = {
 '本': ('hero-headings-atlas',420,(95,224,157,281)),
 '航': ('hero-headings-atlas',420,(91,315,162,384)),
 '行': ('hero-headings-atlas',420,(163,315,219,384)),
 '时': ('original-copy-atlas',480,(284,43,310,72)),
 '间': ('original-copy-atlas',480,(310,43,337,72)),
 '在': ('original-copy-atlas',480,(21,196,47,225)),
 '哪': ('project-copy-atlas',480,(318,184,355,225)),
 '儿': ('project-copy-atlas',480,(355,184,385,225)),
 '了': ('project-copy-atlas',480,(386,182,414,225)),
 '记': ('review-copy-atlas',480,(153,178,191,224)),
 '这': ('review-copy-atlas',480,(69,10,109,56)),
 '一': ('review-copy-atlas',480,(108,12,141,47)),
 '留': ('original-copy-atlas',480,(192,44,217,74)),
 '，': ('project-copy-atlas',480,(174,196,192,225)),
}
new_order = '期迹花飞员手路我下什么站'
phrases = [
 ('trajectory','本期航迹'),('time','时间花在哪儿'),('pilot','飞行员手记'),
 ('reflection','这一路，我留下了什么？'),('next','下一站')
]
cap = 100
def pickup(im):
  gray=ImageOps.grayscale(im)
  alpha=gray.point(lambda v: max(0,min(255,round((245-v)*1.55))))
  bbox=alpha.point(lambda v: 255 if v>38 else 0).getbbox()
  if not bbox: raise ValueError('blank glyph cell')
  x0,y0,x1,y1=bbox
  return alpha.crop((max(0,x0-2),max(0,y0-2),min(alpha.width,x1+2),min(alpha.height,y1+2)))
def approved_glyph(atlas, proof, box):
  im=Image.open(root/(atlas+'.png')).convert('RGB')
  scale=im.width/proof
  return pickup(im.crop(tuple(round(x*scale) for x in box)))

def companion_glyph(i):
  im=Image.open(companion).convert('RGB')
  w,h=im.size
  x,y=i%4,i//4
  return pickup(im.crop((round(w*x/4),round(h*y/3),round(w*(x+1)/4),round(h*(y+1)/3))))
def fitted(ch, alpha):
  fit = {'一': (63,22), '，': (20,34), '？':(44,62),'儿':(70,71),'了':(55,71),'么':(74,68),'下':(72,73)}
  max_w,max_h=fit.get(ch,(76,75))
  w,h=alpha.size
  ratio=min(max_w/w,max_h/h)
  return alpha.resize((max(1,round(w*ratio)),max(1,round(h*ratio))),Image.Resampling.LANCZOS)
def render(phrase, glyphs):
  sizes = [(ch, fitted(ch,glyphs[ch])) for ch in phrase]
  # Gap small, baseline nearly level; the original outlines retain their rhythm.
  margin=5
  width=sum(mask.width+(7 if ch=='，' else 11) for ch,mask in sizes)+2*margin-9
  output=Image.new('RGBA',(width,cap))
  curs=margin
  for ch,mask in sizes:
    y=round(49-mask.height/2)+{'一':1,'，':23,'儿':2,'了':1}.get(ch,0)
    tile=Image.new('RGBA',mask.size,(62,53,45,255))
    tile.putalpha(mask)
    output.alpha_composite(tile,(curs,y))
    curs+=mask.width+(7 if ch=='，' else 11)
  return output

glyphs={ch:approved_glyph(*asset) for ch,asset in approved.items()}
glyphs.update({ch:companion_glyph(i) for i,ch in enumerate(new_order)})
# The question mark is deliberately quiet, a tapered hook and dot matching the artwork.
from PIL import ImageDraw
mark=Image.new('L',(80,105)); draw=ImageDraw.Draw(mark)
draw.line([(15,24),(20,17),(28,12),(38,10),(49,13),(57,20),(58,30),(51,40),(41,48),(34,59),(34,65)],fill=202,width=6,joint='curve')
draw.ellipse((30,82,39,91),fill=200)
glyphs['？']=mark.crop(mark.getbbox())
out=Path(__file__).resolve().parent.parent/'src/assets/review-logbook'
metrics={}
for name,phrase in phrases:
  im=render(phrase,glyphs)
  im.save(out/('hero-ink-'+name+'.webp'),lossless=True,method=6)
  metrics[name]=im.width
(out/'hero-ink-widths.json').write_text(json.dumps(metrics, separators=(',',':'))+'\n')
