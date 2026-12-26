// Browser Canvas renderer. Floor art is static. Lamps, gates, actors and controls live in Foundry.
export function render({ index: i, icon }) {
  const canvas = document.createElement("canvas"),
    g = canvas.getContext("2d");
  canvas.width = icon ? 300 : 2000;
  canvas.height = icon ? 300 : 1200;
  const ink = "#0a111e",
    gold = "#ffcb72",
    sea = "#65f7eb",
    hot = "#fc537f",
    paper = "#fff5d2";
  const tone = [gold, hot, sea, "#bda4ff"][i];
  function block(x, y, w, h, c, r = 0, border = null, line = 2) {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fillStyle = c;
    g.fill();
    if (border) {
      g.strokeStyle = border;
      g.lineWidth = line;
      g.stroke();
    }
  }
  function text(x, y, label, size, color = paper) {
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = color;
    g.font = "900 " + size + "px Arial";
    g.fillText(label, x, y);
  }
  function circle(x, y, r, c) {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  function glow(x, y, r, c) {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, c + "50");
    grad.addColorStop(1, c + "00");
    circle(x, y, r, grad);
  }
  function rail(x, y, w, h, c) {
    block(x, y + 7, w, h, ink, 5);
    block(x, y, w, h, "#202d3b", 5, "#050914", 5);
    block(x + 6, y + 6, w - 12, h - 12, "#465367", 3, c);
    for (let m = 14; m < Math.max(w, h) - 8; m += 32) circle(x + (w > h ? m : w / 2), y + (h > w ? m : h / 2), 3, ink);
  }
  if (icon) {
    const c = icon === "live" ? hot : icon === "safe" ? sea : gold;
    block(14, 14, 272, 272, ink, 48, c, 10);
    if (icon === "ticket") {
      block(40, 75, 220, 150, gold, 8);
      for (let x of [40, 260]) circle(x, 150, 24, ink);
      text(150, 150, "007", 68, ink);
    } else if (icon === "tool") {
      g.translate(150, 150);
      g.rotate(0.75);
      block(-17, -60, 34, 156, sea, 14);
      circle(0, -58, 46, sea);
      block(-22, -115, 44, 61, ink, 5);
      circle(0, 75, 9, ink);
    } else {
      circle(150, 118, 78, "#44516a");
      circle(150, 118, 70, ink);
      circle(150, 118, 56, c);
      circle(133, 102, 21, "#ffffff70");
      text(150, 232, icon === "live" ? "LIVE" : "SAFE", 45, c);
    }
  } else {
    block(0, 0, 2000, 1200, ink);
    let seed = 1701;
    const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    for (let x = 0; x < 20; x++)
      for (let y = 1; y < 11; y++) {
        const shade = ["#283747", "#39273c", "#213646", "#302d49"][i];
        block(x * 100 + 1, y * 100 + 1, 98, 98, shade, 4);
        block(x * 100 + 3, y * 100 + 3, 94, 94, "rgba(255,255,255," + random() * 0.057 + ")", 3);
      }
    for (let x = 0; x < 2000; x += 40) {
      block(x + 2, 107, 30, 8, tone);
      block(x + 2, 1085, 30, 8, tone);
    }
    for (let x = 0; x < 2000; x += 200) {
      glow(x, 115, 155, tone);
      glow(x, 1080, 150, tone);
    }
    text(170, 57, "FLOOR   01    /    0" + (i + 1), 28, tone);
    text(1000, 56, ["THE LOST & FOUND", "OVERSIZE RETURNS", "EXPRESS DELIVERY", "THE QUIET COUNTER"][i], 50);
    text(1790, 57, "HUSH  •  DEPARTMENT STORE", 22, tone);
    text(
      1000,
      1150,
      [
        "TAKE A NUMBER      /      ONE PRIZE PER RECEIPT",
        "KEEP HANDS CLEAR      /      NO REFUNDS AFTER COMPRESSION",
        "MERGE RIGHT      /      BRAKES SOLD SEPARATELY",
        "SAFEROOM      /      PRESENT RECEIPT OR WITNESS",
      ][i],
      26,
      tone,
    );
    function parcel(x, y, s, c) {
      block(x + 6, y + 9, s, s, ink, 6);
      block(x, y, s, s, c, 6, ink, 3);
      block(x + 6, y + 6, s - 12, s - 12, "#0001", 3, "#fff5");
      block(x + s * 0.42, y, s * 0.15, s, gold);
      block(x, y + s * 0.42, s, s * 0.15, gold);
      circle(x + s / 2, y + s / 2, s * 0.13, "#ad5d29");
      circle(x + s / 2 - 2, y + s / 2 - 2, s * 0.09, gold);
    }
    function chevron(x, y, c) {
      g.fillStyle = c;
      g.beginPath();
      for (const [a, b] of [
        [0, 0],
        [27, 0],
        [46, 37],
        [27, 74],
        [0, 74],
        [19, 37],
      ])
        g.lineTo(x + a, y + b);
      g.fill();
    }
    function belt(y) {
      block(50, y, 1880, 150, ink, 10);
      for (let x = 66; x < 1923; x += 25) block(x, y + 8, 21, 134, "#364559", 6, "#515d75");
      for (let x = 86; x < 1900; x += 190) chevron(x, y + 37, hot);
      rail(50, y, 1880, 18, gold);
      rail(50, y + 132, 1880, 18, gold);
    }
    function aisle(x, y, w) {
      block(x, y, w, 152, ink, 14, gold);
      for (let j = x + 22; j < x + w - 90; j += 100)
        parcel(j, y + 26, 90, ["#b03259", "#007c84", "#4b528f"][Math.floor(random() * 3)]);
    }
    if (i === 0) {
      for (const y of [180, 860]) {
        aisle(90, y, 520);
        aisle(1430, y, 470);
      }
      for (let j = 0; j < 4; j++) circle(900, 600, 315 - j * 16, j % 2 ? ink : "#af8959");
      circle(900, 600, 237, "#702941");
      circle(900, 600, 215, "#4b1c3b");
      text(900, 492, "NOW SERVING", 29, gold);
      text(900, 608, "007", 115);
      text(900, 710, "CLAIMS", 28, gold);
      for (let x = 1250; x < 1840; x += 100) chevron(x, 612, gold);
    } else if (i === 1) {
      belt(210);
      belt(850);
      for (const [x, y] of [
        [245, 235],
        [645, 879],
        [1175, 250],
        [1670, 877],
      ])
        parcel(x, y, 88, "#af4d3f");
      for (let x = 680; x < 1290; x += 60) {
        block(x, 433, 35, 16, hot);
        block(x, 754, 35, 16, hot);
      }
      text(980, 487, "PRESS   /   02", 32, hot);
      text(550, 466, "STOP", 24, gold);
    } else if (i === 2) {
      for (const y of [180, 990]) rail(42, y, 1916, 32, sea);
      for (let y = 285; y < 990; y += 175) for (let x = 50; x < 1900; x += 160) block(x, y, 78, 9, "#ffffff6b");
      for (let x = 485; x < 1850; x += 330) chevron(x, 565, sea);
      for (let x = 0; x < 2; x++)
        for (let y = 0; y < 18; y++) if ((x + y) % 2 === 0) block(1690 + x * 40, 240 + y * 40, 40, 40, "#e1eaf2aa");
      for (const [x, y] of [
        [650, 365],
        [890, 827],
        [1480, 348],
      ])
        parcel(x, y, 89, "#94624a");
    } else {
      block(104, 232, 956, 744, "#221a36", 36, gold, 5);
      block(120, 248, 924, 712, "#572f52", 30, "#f8c983", 2);
      for (let x = 145; x < 1030; x += 48) {
        circle(x, 277, 5, gold);
        circle(x, 935, 5, gold);
      }
      text(580, 363, "QUIET  PLEASE", 42, gold);
      for (let x = 1420; x < 1920; x += 50) {
        block(x, 414, 44, 370, "#56617c", 3, "#879db2");
        block(x, 420, 9, 358, ink);
      }
      text(1660, 356, "DOWN    /    02", 38, sea);
      for (const x of [190, 839, 1420, 1760]) parcel(x, 808, 80, "#477d90");
    }
    for (const y of [125, 704]) rail(1281, y, 38, 370, tone);
    for (const y of [493, 702]) {
      circle(1300, y, 30, ink);
      circle(1300, y, 19, tone);
    }
    for (let j = 0; j < 4900; j++) {
      const x = random() * 2000,
        y = 130 + random() * 940;
      block(x, y, random() * 5, 1, "#fff1");
    }
  }
  return canvas.toDataURL("image/png").split(",")[1];
}
