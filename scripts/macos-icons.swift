import AppKit

if CommandLine.arguments.count == 4, CommandLine.arguments[1] == "--set-icon" {
    guard let icon = NSImage(contentsOfFile: CommandLine.arguments[2]),
          NSWorkspace.shared.setIcon(icon, forFile: CommandLine.arguments[3], options: []) else {
        fatalError("Cannot set the Finder icon on the disk image")
    }
    exit(0)
}

// Run from the checkout root as part of build:companion. Keep the editable
// SVG in the app and rasterize only for formats that need fixed pixel sizes.
let dist = URL(fileURLWithPath: CommandLine.arguments.dropFirst().first ?? "dist", isDirectory: true)
let resources = dist.appendingPathComponent("Concordium.app/Contents/Resources")
let svg = try Data(contentsOf: URL(fileURLWithPath: "assets/concordium-app.svg"))
guard let mark = NSImage(data: svg) else { fatalError("Cannot read assets/concordium-app.svg") }
try svg.write(to: resources.appendingPathComponent("Forge.svg"))

func drawDownloadBadge(_ context: CGContext, pixels: Int) {
    let scale = CGFloat(pixels) / 256
    context.scaleBy(x: scale, y: scale)
    let navy = NSColor(srgbRed: 0.04, green: 0.12, blue: 0.20, alpha: 1)
    context.setStrokeColor(navy.cgColor)
    context.setFillColor(NSColor(srgbRed: 1, green: 0.74, blue: 0.2, alpha: 1).cgColor)
    context.setLineWidth(6)
    context.addEllipse(in: CGRect(x: 156, y: 8, width: 92, height: 92))
    context.drawPath(using: .fillStroke)
    context.setLineWidth(9)
    context.setLineCap(.round)
    context.setLineJoin(.round)
    context.addLines(between: [CGPoint(x: 202, y: 80), CGPoint(x: 202, y: 46)])
    context.addLines(between: [CGPoint(x: 185, y: 62), CGPoint(x: 202, y: 45), CGPoint(x: 219, y: 62)])
    context.addLines(between: [CGPoint(x: 180, y: 31), CGPoint(x: 224, y: 31)])
    context.strokePath()
}

func render(pixels: Int, installer: Bool, to file: URL) throws {
    let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: pixels, pixelsHigh: pixels,
        bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
        colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    defer { NSGraphicsContext.restoreGraphicsState() }
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)!
    let rect = CGRect(x: 0, y: 0, width: pixels, height: pixels)
    NSColor.clear.setFill()
    rect.fill(using: .copy)
    let inset = (CGFloat(pixels) * 100 / 1024).rounded()
    mark.draw(in: rect.insetBy(dx: inset, dy: inset))
    if installer { drawDownloadBadge(NSGraphicsContext.current!.cgContext, pixels: pixels) }
    try bitmap.representation(using: .png, properties: [:])!.write(to: file)
}

for installer in [false, true] {
    let iconset = dist.appendingPathComponent(installer ? "Concordium-installer.iconset" : "Concordium.iconset")
    try FileManager.default.createDirectory(at: iconset, withIntermediateDirectories: true)
    for size in [16, 32, 128, 256, 512] {
        for scale in [1, 2] {
            let suffix = scale == 2 ? "@2x" : ""
            let file = iconset.appendingPathComponent("icon_\(size)x\(size)\(suffix).png")
            try render(pixels: size * scale, installer: installer, to: file)
            if installer && size * scale == 1024 {
                try Data(contentsOf: file).write(to: dist.appendingPathComponent("Concordium-installer.png"))
            }
        }
    }
}
