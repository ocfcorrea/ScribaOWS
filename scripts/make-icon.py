"""Cria o ícone do ScribaOWS com a paleta do projeto."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
ASSETS.mkdir(exist_ok=True)

scale = 4
image = Image.new("RGBA", (256 * scale, 256 * scale), (0, 0, 0, 0))
draw = ImageDraw.Draw(image)
draw.rounded_rectangle((10 * scale, 10 * scale, 246 * scale, 246 * scale), radius=54 * scale, fill="#016D6F")
draw.rounded_rectangle((19 * scale, 19 * scale, 237 * scale, 237 * scale), radius=46 * scale, outline="#6DAFB0", width=3 * scale)

font_path = Path("C:/Windows/Fonts/segoeuib.ttf")
if not font_path.exists():
    font_path = Path("C:/Windows/Fonts/arialbd.ttf")
font = ImageFont.truetype(str(font_path), 162 * scale)
bounds = draw.textbbox((0, 0), "S", font=font)
x = (image.width - (bounds[2] - bounds[0])) / 2 - bounds[0]
y = (image.height - (bounds[3] - bounds[1])) / 2 - bounds[1] - 4 * scale
draw.text((x, y), "S", font=font, fill="#F8FAFA")

icon = image.resize((256, 256), Image.Resampling.LANCZOS)
icon.save(ASSETS / "icon.png")
icon.save(ASSETS / "icon.ico", sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)])
