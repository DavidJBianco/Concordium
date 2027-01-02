import SwiftUI

// A single status item survives changes to the SwiftUI window scenes.
@MainActor final class MenuControls: NSObject, NSWindowDelegate {
    private let model: Model
    private let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
    private var openWindow: OpenWindowAction?
    private var monitors: [Any] = []
    private var panel: MenuPanel?
    private let navigation = MenuNavigation()

    init(model: Model) {
        self.model = model
        super.init()
        item.button?.target = self
        item.button?.action = #selector(toggle)
        item.button?.sendAction(on: [.leftMouseDown, .rightMouseDown])
        updateIcon()
    }

    func updateIcon() {
        item.button?.image = model.running ? ForgeMark.running : ForgeMark.stopped
        item.button?.setAccessibilityLabel("Concordium, \(model.serverStatus.message), \(model.foundryStatus.message)")
    }

    func launch(_ openWindow: OpenWindowAction) {
        guard self.openWindow == nil else { return }
        self.openWindow = openWindow
        NSApp.appearance = model.appearance.native
        if !model.startInMenuBar { openWindow(id: "main") }
        Task {
            await model.launch()
            #if COMPANION_MENU_TEST
            Task { await MenuCheck.run(model, openWindow: openWindow) }
            #endif
            while !Task.isCancelled {
                if !NSApp.windows.contains(where: { $0.title == "Concordium" && $0.isVisible }) {
                    await model.refresh()
                }
                try? await Task.sleep(for: .seconds(model.running && model.status?.bridge?.connected == true ? 8 : 2))
            }
        }
    }

    static func show(_ openWindow: OpenWindowAction) {
        openWindow(id: "main")
        NSApp.activate(ignoringOtherApps: true)
    }

    static func quit(_ model: Model) {
        // Keep the owner alive through pending work, including delayed shutdown.
        Task {
            if model.holding { await model.stop() }
            if !model.holding { NSApp.terminate(nil) }
        }
    }

    @objc private func toggle() {
        if panel != nil { dismiss(); return }
        guard openWindow != nil, NSApp.modalWindow == nil, let button = item.button, button.window != nil else { return }
        navigation.quick = false
        navigation.selection = nil
        let popup = MenuPanel(contentRect: .zero, styleMask: [.borderless, .nonactivatingPanel],
                              backing: .buffered, defer: false)
        panel = popup
        popup.title = "Concordium Menu"
        popup.handle = { [weak self] in self?.handle($0) ?? false }
        popup.delegate = self
        popup.level = .popUpMenu
        popup.collectionBehavior = [.transient, .moveToActiveSpace, .fullScreenAuxiliary]
        popup.isOpaque = false
        popup.backgroundColor = .clear
        popup.hasShadow = true
        popup.hidesOnDeactivate = false
        let host = NSHostingController(rootView: StatusMenu(model: model,
            icon: Bundle.main.image(forResource: "Forge.svg") ?? NSApp.applicationIconImage,
            navigation: navigation, perform: { [weak self] in self?.select($0) })
            .onGeometryChange(for: CGSize.self) { $0.size } action: { [weak self, weak popup] size in
                if let popup, self?.panel === popup { self?.position(size) }
            }
            .task { [weak self, weak popup] in
                while !Task.isCancelled, let self, let popup, self.panel === popup {
                    await self.model.refresh()
                    try? await Task.sleep(for: .seconds(1))
                }
            })
        host.sizingOptions = []
        popup.contentViewController = host
        position(host.view.fittingSize)
        button.highlight(true)
        popup.makeKeyAndOrderFront(nil)
        let clicks: NSEvent.EventTypeMask = [.leftMouseDown, .rightMouseDown, .otherMouseDown]
        if let local = NSEvent.addLocalMonitorForEvents(matching: clicks, handler: { [weak self] event in
            if let self, event.window !== self.panel, event.window !== self.item.button?.window { self.dismiss() }
            return event
        }) { monitors.append(local) }
        if let outside = NSEvent.addGlobalMonitorForEvents(matching: clicks, handler: { [weak self] _ in
            self?.dismiss()
        }) { monitors.append(outside) }
    }

    private func position(_ size: CGSize) {
        guard let panel, let button = item.button, let window = button.window else { return }
        let rect = window.convertToScreen(button.convert(button.bounds, to: nil))
        let area = (window.screen ?? NSScreen.main)?.visibleFrame ?? window.frame
        let x = min(max(area.minX + 4, rect.midX - size.width / 2), area.maxX - size.width - 4)
        let y = min(rect.minY, area.maxY) - 4 - size.height
        panel.setFrame(NSRect(x: x.rounded(), y: max(area.minY, y.rounded()),
                              width: size.width, height: size.height), display: true)
        panel.invalidateShadow()
    }

    func windowDidResignKey(_ notification: Notification) { dismiss() }

    private func dismiss() {
        guard let popup = panel else { return }
        panel = nil
        popup.delegate = nil
        monitors.forEach(NSEvent.removeMonitor)
        monitors.removeAll()
        item.button?.highlight(false)
        popup.orderOut(nil)
    }

    private func handle(_ event: NSEvent) -> Bool {
        let flags = event.modifierFlags.intersection([.command, .option, .control, .shift])
        if flags == .command {
            switch event.charactersIgnoringModifiers {
            case ",": select(.settings)
            case "q": select(.quit)
            default: return false
            }
            return true
        }
        guard flags.isEmpty || (flags == .shift && event.keyCode == 48) else { return false }
        switch event.keyCode {
        case 53 where !navigation.quick: dismiss()
        case 53, 123:
            guard navigation.quick else { return false }
            select(.back)
        case 124 where navigation.selection == .quick: select(.quick)
        case 125, 126, 48:
            navigation.move(event.keyCode == 126 || flags == .shift ? -1 : 1, model: model)
        case 36, 49, 76:
            if let item = navigation.selection, navigation.commands(model).contains(item) { select(item) }
        default: return false
        }
        return true
    }

    private func select(_ command: MenuCommand) {
        guard let openWindow, panel != nil, model.menuEnabled(command) else { return }
        if command == .quick || command == .back {
            guard (command == .quick) != navigation.quick else { return }
            navigation.quick = command == .quick
            navigation.selection = navigation.quick ? .worlds : .quick
            return
        }
        dismiss()
        switch command {
        case .quick, .back: return
        case .quit: Self.quit(model); return
        case .about:
            openWindow(id: "about")
            NSApp.activate(ignoringOtherApps: true)
            return
        case .show: model.section = .overview
        case .settings: model.section = .general
        case .clients: model.section = .apps
        case .help, .connection: model.section = .help
        case .worlds: model.section = .worlds
        case .storage: model.section = .storage
        case .pairing, .issue: model.section = .overview
        case .start: model.start(); return
        case .stop: model.confirmStop = true
        }
        Self.show(openWindow)
    }
}

final class MenuPanel: NSPanel {
    var handle: ((NSEvent) -> Bool)?
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { false }
    override func performKeyEquivalent(with event: NSEvent) -> Bool {
        handle?(event) == true || super.performKeyEquivalent(with: event)
    }
    override func sendEvent(_ event: NSEvent) {
        if event.type == .keyDown, handle?(event) == true { return }
        super.sendEvent(event)
    }
}
