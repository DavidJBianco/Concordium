import SwiftUI

// Exercise this app's real SwiftUI scenes and status item, without scripting
// other apps or needing Accessibility access on the host Mac.
@MainActor enum MenuCheck {
    static func prepare(_ cli: CLI) {
        guard let home = ProcessInfo.processInfo.environment["HOME"],
              URL(fileURLWithPath: home).lastPathComponent.hasPrefix("concordium-menu-"),
              cli.registration.args[3] == home + "/profile" else {
            fatalError("Run the menu check with its temporary profile.")
        }
        UserDefaults.standard.register(defaults: ["startInMenuBar." + cli.registration.args[5]: true])
    }

    private static func button(in view: NSView) -> NSStatusBarButton? {
        if let item = view as? NSStatusBarButton { return item }
        for child in view.subviews {
            if let item = button(in: child) { return item }
        }
        return nil
    }

    private static var menuButton: NSStatusBarButton? {
        for window in NSApp.windows {
            if let view = window.contentView, let item = button(in: view) { return item }
        }
        return nil
    }

    private static var visible: Bool {
        NSApp.windows.contains { $0.title == "Concordium" && $0.isVisible }
    }

    private static func expect(_ message: String, _ condition: () -> Bool) async {
        for _ in 0..<120 {
            if condition() { return }
            try? await Task.sleep(for: .milliseconds(100))
        }
        fatalError(message)
    }

    private static var panel: NSWindow? {
        NSApp.windows.first { $0.isVisible && $0 is MenuPanel }
    }

    private static func openPanel() async {
        let items = NSApp.windows.compactMap { $0.contentView.flatMap { button(in: $0) } }
        precondition(items.count == 1, "Unexpected number of anvil buttons")
        items[0].performClick(nil)
        await expect("Anvil click did not open the menu") { panel != nil }
        try? await Task.sleep(for: .milliseconds(300))
        precondition(panel?.isKeyWindow == true && panel?.frame.width == 284)
        precondition(panel!.frame.height >= 360 && panel!.frame.height <= 400)
    }

    private static func key(_ code: UInt16, _ value: String, _ modifiers: NSEvent.ModifierFlags = []) async {
        guard let panel else { fatalError("No menu for key \(code)") }
        for type in [NSEvent.EventType.keyDown, .keyUp] {
            NSApp.sendEvent(NSEvent.keyEvent(with: type, location: .zero, modifierFlags: modifiers,
                timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: panel.windowNumber,
                context: nil, characters: value, charactersIgnoringModifiers: value,
                isARepeat: false, keyCode: code)!)
        }
        try? await Task.sleep(for: .milliseconds(150))
    }

    private static func quickActions() async {
        for _ in 0..<4 { await key(125, "\u{f701}", .function) }
        await key(124, "\u{f703}", .function)
        await expect("Quick Actions did not fit its commands") {
            guard let panel else { return false }
            return panel.frame.width == 284 && (140...147).contains(panel.frame.height)
        }
    }

    static func run(_ model: Model, openWindow: OpenWindowAction) async {
        precondition(model.autoStart && model.holding && !visible)
        await expect("The menu did not reflect the background server") {
            model.running && menuButton?.image?.tiffRepresentation == ForgeMark.running.tiffRepresentation
        }
        if ProcessInfo.processInfo.environment["CONCORDIUM_TEST_SETUP"] == "1" {
            await expect("Pairing did not open the window and sheet") {
                visible && !model.busy && model.status?.bridge?.pending != nil &&
                    NSApp.windows.contains { $0.title == "Concordium" && $0.attachedSheet != nil }
            }
            await openPanel()
            await key(125, "\u{f701}", .function)
            await key(36, "\r")
            precondition(panel == nil && model.status?.bridge?.paired?.isEmpty == true)
            let request = model.status!.bridge!.pending!
            precondition(request.origin == "https://new-site.example")
            await model.respond(to: request)
            await expect("Decline did not dismiss the sheet") {
                model.waitingForFoundry && NSApp.windows.allSatisfy { $0.attachedSheet == nil }
            }
            precondition(model.status?.bridge?.paired?.isEmpty == true)
            print("First launch started without a site. A new site opened pairing from the menu bar and decline dismissed it.")
            MenuControls.quit(model)
            return
        }
        precondition(!visible)
        if ProcessInfo.processInfo.environment["CONCORDIUM_TEST_CRASH"] == "1" {
            // The parent test will terminate this disposable app with a client attached.
            return
        }
        await openPanel()
        await key(125, "\u{f701}", .function)
        await key(36, "\r")
        await expect("Show Concordium did not open the main window") {
            visible && panel == nil && model.section == .overview && model.settings != nil && !model.busy
        }
        await openPanel()
        await quickActions()
        await key(123, "\u{f702}", .function)
        await expect("Left did not return to the full menu") { (panel?.frame.height ?? 0) >= 360 }
        await key(124, "\u{f703}", .function)
        await key(53, "\u{1b}")
        await expect("Escape did not return from Quick Actions") { (panel?.frame.height ?? 0) >= 360 }
        await key(124, "\u{f703}", .function)
        await key(49, " ")
        await expect("Space did not open Paired Worlds") { panel == nil && model.section == .worlds }
        await openPanel()
        await key(53, "\u{1b}")
        await expect("Escape did not close the panel") { panel == nil }
        await openPanel()
        let window = NSApp.windows.first { $0.title == "Concordium" && $0.isVisible }!
        for type in [NSEvent.EventType.leftMouseDown, .leftMouseUp] {
            NSApp.postEvent(NSEvent.mouseEvent(with: type, location: NSPoint(x: 8, y: 12),
                modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
                windowNumber: window.windowNumber, context: nil, eventNumber: 1,
                clickCount: 1, pressure: 1)!, atStart: false)
        }
        await expect("Outside click did not dismiss the panel") { panel == nil }
        await openPanel()
        await key(43, ",", .command)
        await expect("Settings shortcut failed") { panel == nil && model.section == .general }
        await openPanel()
        await quickActions()
        await key(125, "\u{f701}", .function)
        await key(125, "\u{f701}", .function)
        await key(36, "\r")
        await expect("Stop bypassed the confirmation") {
            model.confirmStop && model.running && panel == nil && window.attachedSheet != nil
        }
        model.confirmStop = false
        await expect("Cancellation left the sheet open") { window.attachedSheet == nil }
        precondition(model.running)
        NSApp.windows.first { $0.title == "Concordium" }?.close()
        await expect("Window did not close") { !visible }
        await model.refresh()
        precondition(model.holding && model.status?.activity?["companion"] == 1)
        await model.stop()
        await expect("The menu did not return to the stopped anvil") {
            model.status?.running == false && menuButton?.image?.tiffRepresentation == ForgeMark.stopped.tiffRepresentation
        }
        MenuControls.show(openWindow)
        await expect("Could not reopen the window") { visible && !model.busy }
        await model.launch()
        precondition(!model.holding && !model.running)
        await openPanel()
        await quickActions()
        await key(125, "\u{f701}", .function)
        await key(125, "\u{f701}", .function)
        await key(36, "\r")
        await expect("Server did not restart before quit") { model.holding && model.running }
        print("Menu-only auto-start, running anvil, window close, stop, reopen and restart passed.")
        await openPanel()
        await key(12, "q", .command)
    }
}
