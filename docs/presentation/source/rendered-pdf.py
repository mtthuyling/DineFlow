import sys
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader
images=sorted(Path(sys.argv[1]).glob('slide-*.png'))
c=canvas.Canvas(sys.argv[2],pagesize=(960,540),pageCompression=1)
c.setTitle(Path(sys.argv[2]).stem.replace('_',' '))
c.setAuthor('DineFlow team')
for image in images:
    c.drawImage(ImageReader(str(image)),0,0,width=960,height=540)
    c.showPage()
c.save()
print(f'PDF exported: {len(images)} pages')
