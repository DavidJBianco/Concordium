// Draw original scale plans directly to a local canvas. No external images.
export function render({ label, color, station }) {
  const canvas = document.createElement("canvas"),
    c = canvas.getContext("2d");
  const icon = !!label;
  canvas.width = icon ? 240 : station ? 2600 : 1800;
  canvas.height = icon ? 240 : 1200;
  function box(x, y, w, h, fill, edge, width = 4) {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = width;
      c.strokeRect(x, y, w, h);
    }
  }
  function path(coords, color, width = 4) {
    c.beginPath();
    for (const [x, y] of coords) c.lineTo(x, y);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function title(text, x, y, size = 29, fill = "#183540") {
    c.font = "bold " + size + "px Georgia";
    c.fillStyle = fill;
    c.textAlign = "center";
    c.fillText(text, x, y);
  }
  const ink = "#183540",
    cream = "#f6ebcc",
    gold = "#c99e56",
    floor = "#e0d4b2";
  if (icon) {
    for (const [r, fill] of [
      [119, ink],
      [111, cream],
      [102, color],
      [95, ink],
      [90, color],
    ]) {
      c.beginPath();
      c.arc(120, 120, r, 0, Math.PI * 2);
      c.fillStyle = fill;
      c.fill();
    }
    title(label, 120, 149, label.length > 2 ? 62 : 84, cream);
    path(
      [
        [80, 173],
        [160, 173],
      ],
      cream,
      4,
    );
  } else {
    box(0, 0, canvas.width, 1200, "#275760");
    for (let y = 0; y < 1200; y += 24)
      for (let x = -80; x < canvas.width; x += 96)
        path(
          [
            [x, y],
            [x + 12, y - 5],
            [x + 24, y],
            [x + 36, y - 5],
            [x + 48, y],
          ],
          "#90aca5",
          1.4,
        );
    if (!station) {
      box(0, 0, 1050, 1200, cream);
      box(1050, 0, 45, 1200, gold, ink);
      for (const y of [300, 800]) {
        box(1050, y, 560, 140, "#bf915f", ink, 8);
        for (let x = 1070; x < 1610; x += 25)
          path(
            [
              [x, y + 4],
              [x, y + 136],
            ],
            ink,
            1,
          );
        for (const x of [1140, 1400, 1560]) box(x, y - 10, 28, 26, ink);
      }
      box(100, 200, 800, 800, floor, ink, 11);
      box(220, 310, 550, 95, "#b97f49", ink);
      title("HARBOR  OFFICE", 495, 370, 34, cream);
      box(730, 490, 160, 160, cream, gold, 7);
      title("QUAY PA", 232, 635, 23);
      title("TIDES", 810, 580);
      box(882, 700, 40, 106, floor);
      title("PIER    I", 1330, 260, 34, cream);
      title("PIER    II", 1330, 760, 34, cream);
      title("TO  THE  HEADLAND   →", 1350, 1050, 29, cream);
    } else {
      box(0, 0, 1300, 1200, cream);
      box(100, 200, 1200, 800, floor, ink, 12);
      box(100, 600, 600, 400, "#cfb894", ink, 10);
      box(530, 588, 120, 24, floor);
      box(200, 710, 200, 160, "#af8455", ink);
      title("DYNAMO", 300, 803);
      for (const x of [245, 305, 365]) box(x, 740, 15, 15, cream);
      box(180, 280, 425, 118, ink, gold);
      title("RECEIVER", 392, 350, 36, cream);
      for (const y of [275, 794]) box(1050, y, 165, 115, "#bb9b6d", ink);
      title("SERVICE", 1132, 342);
      title("LOCKER", 1132, 860);
      box(1294, 500, 410, 100, "#d1bda2", ink);
      path(
        [
          [1300, 501],
          [1300, 599],
        ],
        "#ad4435",
        13,
      );
      for (let x = 1340; x < 1700; x += 40)
        path(
          [
            [x, 504],
            [x, 594],
          ],
          ink,
          2,
        );
      title("CAVE  STEPS", 1510, 460, 30, cream);
      title("TX", 904, 350, 30);
      for (const [x, w] of [
        [1700, 300],
        [2120, 390],
      ]) {
        box(x, 290, w, 530, "#847b68", ink, 8);
        box(x + 14, 305, w - 28, 496, floor, gold);
        for (let i = 0; i < 7; i++)
          path(
            [
              [x + 22 + i * 32, 797],
              [x + 33 + i * 32, 773],
              [x + 48 + i * 32, 786],
            ],
            "#ae9976",
            3,
          );
      }
      title("HIGH FORK", 1850, 260, 29, cream);
      title("UPPER GALLERY", 2315, 260, 29, cream);
      title("6 FT", 2060, 505, 24, cream);
      for (const x of [1974, 2146]) {
        c.beginPath();
        c.arc(x, 550, 15, 0, 2 * Math.PI);
        c.lineWidth = 7;
        c.strokeStyle = ink;
        c.stroke();
      }
      title("LOWER LANDING", 1845, 876, 27, cream);
      title("RADIO  ROOM", 957, 967, 29);
    }
    box(50, 32, 1120, 96, ink, gold);
    title(
      station ? "02    /    NORTH  POINT     •     SIGNAL  STATION" : "01    /    GREYHAVEN     •     CUSTOMS  QUAY",
      610,
      94,
      40,
      cream,
    );
    title("19   OCT   1927      /      ONE  SQUARE   ·   5  FT", 540, 1128, 26);
    box(21, 21, canvas.width - 42, 1158, "#00000000", gold, 5);
    path(
      [
        [1650, 167],
        [1680, 72],
        [1710, 167],
        [1680, 143],
        [1650, 167],
      ],
      cream,
    );
    title("N", 1680, 59, 25, cream);
  }
  return canvas.toDataURL("image/png").split(",")[1];
}
