from PIL import Image
import os

assets = r"C:\Users\subha\.cursor\projects\c-MPDF\assets"
out = r"C:\MPDF\public\brand"
os.makedirs(out, exist_ok=True)

files = {
    # Attachment order: image 1 = icon mark, image 2 = Pagexo wordmark
    "icon-source.png": "image-9fd59d7d-adc7-44aa-a82d-b7b19a91e0c3.png",
    "wordmark-source.png": "image-304b627b-3905-45e6-96a1-57eecc2b8b51.png",
}


def make_transparent(src_path: str, dst_path: str, threshold: int = 28) -> Image.Image:
    img = Image.open(src_path).convert("RGBA")
    pixels = img.load()
    w, h = img.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = pixels[x, y]
            if r <= threshold and g <= threshold and b <= threshold:
                pixels[x, y] = (r, g, b, 0)
    img.save(dst_path, "PNG")
    print(f"saved {dst_path} {img.size}")
    return img


for out_name, src_name in files.items():
    make_transparent(os.path.join(assets, src_name), os.path.join(out, out_name))

icon = Image.open(os.path.join(out, "icon-source.png"))
bbox = icon.getbbox()
icon_c = icon.crop(bbox) if bbox else icon
icon_c.save(os.path.join(out, "logo-mark.png"), "PNG")

for size in (32, 64, 180, 192, 512):
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    pad = int(size * 0.08)
    max_side = size - pad * 2
    ratio = min(max_side / icon_c.width, max_side / icon_c.height)
    nw = max(1, int(icon_c.width * ratio))
    nh = max(1, int(icon_c.height * ratio))
    resized = icon_c.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas.paste(resized, ((size - nw) // 2, (size - nh) // 2), resized)
    canvas.save(os.path.join(out, f"logo-mark-{size}.png"), "PNG")
    if size == 32:
        canvas.save(os.path.join(out, "favicon-32.png"), "PNG")

wm = Image.open(os.path.join(out, "wordmark-source.png"))
bbox = wm.getbbox()
wm_c = wm.crop(bbox) if bbox else wm
wm_c.save(os.path.join(out, "logo-wordmark.png"), "PNG")

h = 80
ratio = h / wm_c.height
wm_h = wm_c.resize((max(1, int(wm_c.width * ratio)), h), Image.Resampling.LANCZOS)
wm_h.save(os.path.join(out, "logo-wordmark-header.png"), "PNG")

# Dark-header variants keep original look for OG / splash if needed
Image.open(os.path.join(assets, files["icon-source.png"])).save(os.path.join(out, "logo-mark-dark.png"))
Image.open(os.path.join(assets, files["wordmark-source.png"])).save(os.path.join(out, "logo-wordmark-dark.png"))

print("done", sorted(os.listdir(out)))
