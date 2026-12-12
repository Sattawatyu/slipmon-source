"""Contact sheet of all sprites on a light-blue background, for a quick visual check."""
import sys
from pathlib import Path
from PIL import Image
fs = sorted(Path(__file__).resolve().parent.parent.joinpath("assets/mon").glob("*.webp"),
            key=lambda f: (f.stem.split("_")[0], ["baby", "good2", "evil2", "good3", "evil3"].index(f.stem.split("_")[1])))
W = 150
sheet = Image.new("RGBA", (W * 5, W * ((len(fs) + 4) // 5)), (226, 233, 255, 255))
for i, f in enumerate(fs):
    sheet.alpha_composite(Image.open(f).resize((W, W)), ((i % 5) * W, (i // 5) * W))
sheet.save(sys.argv[1])
