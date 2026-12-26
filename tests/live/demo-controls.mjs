import { createInterface } from "node:readline";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

// Cocoa uses a bottom-left origin. Chrome measures down from the primary display.
export function displays() {
  const single = process.env.SHOWCASE_VIEW === "gm";
  const spec = execFileSync(
    "swift",
    [
      "-e",
      `
    import AppKit
    let screens = NSScreen.screens
    for screen in screens.prefix(2) {
      let v = screen.visibleFrame
      print(Int(v.minX), Int(screens[0].frame.maxY - v.maxY), Int(v.width), Int(v.height))
    }
  `,
    ],
    { encoding: "utf8" },
  );
  const screens = spec
    .trim()
    .split("\n")
    .map((line) => line.split(" ").map(Number));
  if (!single) assert.equal(screens.length, 2, "Connect two displays before running the observed check.");
  const windows = new Set();
  return async (page, gm) => {
    const [left, top, width, height] = screens[gm ? 0 : 1];
    const session = await page.context().newCDPSession(page);
    try {
      const { windowId } = await session.send("Browser.getWindowForTarget");
      assert.ok(!windows.has(windowId), "Each role needs its own window");
      windows.add(windowId);
      await session.send("Browser.setWindowBounds", {
        windowId,
        bounds: { left, top, width: !single && gm && width >= 1800 ? width - 400 : width, height },
      });
      await page.waitForFunction(
        ([x, y, w, h]) => {
          const cx = screenX + outerWidth / 2,
            cy = screenY + outerHeight / 2;
          return cx >= x && cx < x + w && cy >= y && cy < y + h;
        },
        [left, top, width, height],
        { timeout: 5000 },
      );
      console.log(gm ? "GM" : "Player", await page.evaluate(() => [screenX, screenY, outerWidth, outerHeight]));
    } finally {
      await session.detach();
    }
  };
}

// Accept only the current cue. Never queue a later action during narration or a write.
export function operator(input, log = console.log, idle = 15 * 60_000) {
  const lines = createInterface({ input, terminal: false });
  const stopped = new Error("Demonstration stopped");
  let closed = false,
    pending;
  function close() {
    if (closed) return;
    closed = true;
    pending?.reject(stopped);
    lines.close();
  }
  lines.on("close", close);
  lines.on("line", (line) => {
    const command = line.trim().toLowerCase();
    if (command === "quit") return close();
    if (!pending) return;
    if (command === pending.action) {
      pending.resolve();
      pending = undefined;
    } else log("Holding. Enter", pending.action, "or quit.");
  });
  async function cue(action) {
    if (closed) throw stopped;
    log("Holding. Enter", action, "or quit.");
    const timer = setTimeout(close, idle);
    try {
      await new Promise((resolve, reject) => {
        pending = { action, resolve, reject };
      });
    } finally {
      clearTimeout(timer);
    }
  }
  return { cue, close, stopped };
}
