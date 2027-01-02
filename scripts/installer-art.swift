import AppKit

let destination = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let art = NSImage(data: try Data(contentsOf: URL(fileURLWithPath: "assets/installer.svg")))!
for scale in 1...2 {
    let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: 680 * scale, pixelsHigh: 416 * scale,
        bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
        bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
    NSGraphicsContext.current!.cgContext.scaleBy(x: CGFloat(scale), y: CGFloat(scale))
    art.draw(in: NSRect(x: 0, y: 0, width: 680, height: 416))
    func line(_ text: String, _ top: CGFloat, _ font: NSFont, _ color: NSColor) {
        let attributes: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: color]
        let size = text.size(withAttributes: attributes)
        precondition(size.width < 640)
        text.draw(at: NSPoint(x: (340 - size.width / 2).rounded(), y: 416 - top - size.height), withAttributes: attributes)
    }
    let ink = NSColor(srgbRed: 0.02, green: 0.18, blue: 0.27, alpha: 1)
    line("Install Concordium", 16, NSFont(name: "Baskerville-SemiBold", size: 38) ?? .boldSystemFont(ofSize: 34),
         NSColor(srgbRed: 1, green: 0.93, blue: 0.72, alpha: 1))
    line("Drag Concordium to the Applications folder.", 72, .systemFont(ofSize: 16, weight: .semibold), .white)
    line("Eject the disk image, then open Concordium from Applications.", 348, .systemFont(ofSize: 15, weight: .semibold), ink)
    line("Connect your AI client, then pair your Foundry GM tab.", 374, .systemFont(ofSize: 14), ink)
    NSGraphicsContext.restoreGraphicsState()
    let file = scale == 1 ? "installer.png" : "installer@2x.png"
    try bitmap.representation(using: .png, properties: [:])!.write(to: destination.appendingPathComponent(file))
}
