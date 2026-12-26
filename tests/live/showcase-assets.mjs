import { readFile } from "node:fs/promises";

// Both builders use a 3×3 sheet in row order. Crop in the same browser that renders the maps.
export async function readPortraits(gm, castImage) {
  const atlas = await readFile(castImage, "base64");
  return gm.evaluate(async (data) => {
    const image = new Image();
    image.src = "data:image/png;base64," + data;
    await image.decode();
    if (image.width !== image.height || image.width % 3) throw new Error("Expected a square 3×3 cast sheet.");
    const size = image.width / 3;
    return Array.from({ length: 9 }, (_, i) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 320;
      const c = canvas.getContext("2d");
      c.beginPath();
      c.arc(160, 160, 158, 0, Math.PI * 2);
      c.clip();
      c.drawImage(image, (i % 3) * size, Math.floor(i / 3) * size, size, size, 0, 0, 320, 320);
      return canvas.toDataURL().split(",")[1];
    });
  }, atlas);
}
