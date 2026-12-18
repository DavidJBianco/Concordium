import AppKit

// Run from the checkout root as part of build:companion. Keep the editable
// SVG in the app and rasterize only for formats that need fixed pixel sizes.
let dist = URL(fileURLWithPath: "dist", isDirectory: true)
let resources = dist.appendingPathComponent("Concordium.app/Contents/Resources")
let iconset = dist.appendingPathComponent("Concordium.iconset")
try FileManager.default.createDirectory(at: iconset, withIntermediateDirectories: true)
let svg = try Data(contentsOf: URL(fileURLWithPath: "assets/concordium-app.svg"))
guard let mark = NSImage(data: svg) else { fatalError("Cannot read assets/concordium-app.svg") }
try svg.write(to: resources.appendingPathComponent("Forge.svg"))

func render(pixels: Int, inset: Int, to file: URL) throws {
    let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: pixels, pixelsHigh: pixels,
        bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
        colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    defer { NSGraphicsContext.restoreGraphicsState() }
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)!
    let rect = CGRect(x: 0, y: 0, width: pixels, height: pixels)
    NSColor.clear.setFill()
    rect.fill(using: .copy)
    mark.draw(in: rect.insetBy(dx: CGFloat(inset), dy: CGFloat(inset)))
    try bitmap.representation(using: .png, properties: [:])!.write(to: file)
}

for size in [16, 32, 128, 256, 512] {
    for scale in [1, 2] {
        let pixels = size * scale
        let suffix = scale == 2 ? "@2x" : ""
        let file = iconset.appendingPathComponent("icon_\(size)x\(size)\(suffix).png")
        try render(pixels: pixels, inset: Int((Double(pixels) * 100 / 1024).rounded()), to: file)
    }
}
try render(pixels: 1024, inset: 0, to: dist.appendingPathComponent("Concordium-installer.png"))
