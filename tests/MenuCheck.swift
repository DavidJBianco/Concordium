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

    private static var menuImage: NSImage? {
        for window in NSApp.windows {
            if let view = window.contentView, let item = button(in: view) { return item.image }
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

    static func run(_ model: Model, openWindow: OpenWindowAction) async {
        precondition(model.autoStart && model.holding && !visible)
        await expect("The menu did not reflect the background server") {
            model.running && menuImage?.tiffRepresentation == ForgeMark.running.tiffRepresentation
        }
        if ProcessInfo.processInfo.environment["CONCORDIUM_TEST_SETUP"] == "1" {
            await expect("Pairing did not open the window and sheet") {
                visible && !model.busy && model.status?.bridge?.pending != nil &&
                    NSApp.windows.contains { $0.title == "Concordium" && $0.attachedSheet != nil }
            }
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
        MenuControls.show(openWindow)
        await expect("Show Concordium did not open the main window") {
            visible && model.settings != nil && !model.busy
        }
        NSApp.windows.first { $0.title == "Concordium" }?.close()
        await expect("Window did not close") { !visible }
        await model.refresh()
        precondition(model.holding && model.status?.activity?["companion"] == 1)
        await model.stop()
        await expect("The menu did not return to the stopped anvil") {
            model.status?.running == false && menuImage?.tiffRepresentation == ForgeMark.stopped.tiffRepresentation
        }
        MenuControls.show(openWindow)
        await expect("Could not reopen the window") { visible && !model.busy }
        await model.launch()
        precondition(!model.holding && !model.running)
        model.start()
        await expect("Server did not restart before quit") { model.holding && model.running }
        print("Menu-only auto-start, running anvil, window close, stop, reopen and restart passed.")
        MenuControls.quit(model)
    }
}
