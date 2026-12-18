import SwiftUI

@main struct CompanionCheck {
    @MainActor static func main() async throws {
        let app = Bundle.main.executableURL!.deletingLastPathComponent().appendingPathComponent("Concordium.app")
        let cli = try CLI(CommandLine.arguments[1], bundle: app)
        if CommandLine.arguments.dropFirst(2).first == "--client-settings" {
            let settings = try JSONEncoder().encode(["chatgpt": cli.toml, "claude": cli.json])
            FileHandle.standardOutput.write(settings)
            return
        }
        let suite = "dev.concordium.tests." + UUID().uuidString
        let defaults = UserDefaults(suiteName: suite)!
        defer { defaults.removePersistentDomain(forName: suite) }
        let model = Model(cli, defaults: defaults)
        precondition(!model.startInMenuBar && model.appearance == .system)
        model.appearance = .dark
        precondition(Model(cli, defaults: defaults).appearance == .dark)
        model.startInMenuBar = true
        precondition(Model(cli, defaults: defaults).startInMenuBar)
        let other = try CLI(CommandLine.arguments[1].replacingOccurrences(of: cli.registration.args[5], with: "other"), bundle: app)
        let independent = Model(other, defaults: defaults)
        precondition(!independent.startInMenuBar && independent.appearance == .system)
        model.appearance = .light
        precondition(Model(cli, defaults: defaults).appearance == .light)
        model.appearance = .system
        precondition(Model(cli, defaults: defaults).appearance == .system && model.appearance.native == nil)
        model.startInMenuBar = false
        precondition(!Model(cli, defaults: defaults).startInMenuBar)
        let bundle = Bundle(url: app)!
        precondition(bundle.infoDictionary?["CFBundleShortVersionString"] as? String != nil)
        precondition(bundle.infoDictionary?["NSHumanReadableCopyright"] as? String == "© 2026 David J. Bianco")
        precondition(bundle.url(forResource: "LICENSE", withExtension: "txt") != nil)
        let icon = bundle.infoDictionary?["CFBundleIconFile"] as! String
        let dock = NSImage(contentsOf: bundle.resourceURL!.appendingPathComponent(icon))!
        for size in [16, 32, 128, 256, 512, 1024] {
            precondition(dock.representations.contains { $0.pixelsWide == size && $0.pixelsHigh == size })
        }
        precondition(bundle.image(forResource: "Forge.svg") != nil)
        let installer = NSImage(contentsOf: app.deletingLastPathComponent().appendingPathComponent("Concordium-installer.png"))!
        precondition(installer.representations.first?.pixelsWide == 1024)
        for image in [ForgeMark.stopped, ForgeMark.running] {
            precondition(image.isTemplate && image.size == NSSize(width: 18, height: 18))
        }
        precondition(ForgeMark.stopped.tiffRepresentation != ForgeMark.running.tiffRepresentation)
        await model.update()
        precondition(model.editable && model.failure.isEmpty, model.failure)
        precondition(cli.toml.contains("--environment") && cli.json.contains(cli.registration.args[5]))
        let chatGPT = AIApps(model: model)
        let claude = AIApps(model: model, claude: true)
        precondition(chatGPT.settingsFile == "~/.codex/config.toml")
        precondition(claude.settingsFile == "~/Library/Application Support/Claude/claude_desktop_config.json")
        let profile = model.settings!.profile
        let missing = HelpView.openLog(in: profile) { _ in preconditionFailure("No log before first startup") }
        precondition(missing?.contains("no log yet") == true)
        let original = try JSONSerialization.jsonObject(with: Data(CommandLine.arguments[1].utf8)) as! NSDictionary
        let displayed = try JSONSerialization.jsonObject(with: Data(cli.json.utf8)) as! NSDictionary
        precondition(original == displayed)
        let array = String(cli.toml.components(separatedBy: "args = ").last!)
        let arguments = try JSONDecoder().decode([String].self, from: Data(array.utf8))
        precondition(arguments == cli.registration.args)
        model.preferences.address = "http://unsecured.example/game"
        await model.save()
        precondition(model.failure == Notice.address)
        model.preferences.address = " https://Foundry.example:443/game?test=private#chat "
        model.preferences.amount = "0"
        await model.save()
        precondition(model.failure == Notice.time)
        model.preferences.amount = "30"
        model.preferences.unit = .seconds
        await model.update(["workspace", "reset"])
        precondition(model.changed && model.preferences.amount == "30")
        precondition(Notice.failure(CLIError(message: "Another checkout or profile is active."), action: "status")
            .contains("Another copy"))
        precondition(Notice.connection("module")?.contains("Update") == true)
        precondition(Notice.connection(nil) == nil)
        await model.save()
        precondition(model.settings?.idleTimeout == "30s" && model.settings?.configured == true, model.failure)
        precondition(model.settings?.origin == "https://foundry.example")
        precondition(!model.changed && model.preferences.unit == .seconds)
        if let output = ProcessInfo.processInfo.environment["COMPANION_PREVIEW"] {
            _ = NSApplication.shared
            let clipboard = NSPasteboard.withUniqueName()
            defer { clipboard.releaseGlobally() }
            let message = model.message
            for value in [chatGPT.settingsFile, claude.settingsFile, cli.toml, cli.json, AIApps.question] {
                precondition(CopyableText.copy(value, to: clipboard))
                precondition(clipboard.string(forType: .string) == value)
                precondition(model.message == message)
            }
            let picker = NSHostingView(rootView: AppearancePicker(selection: Binding(
                get: { model.appearance }, set: { model.appearance = $0 }
            )))
            let size = picker.fittingSize
            for appearance in Appearance.allCases {
                model.appearance = appearance
                picker.layoutSubtreeIfNeeded()
                precondition(picker.fittingSize == size)
            }
            model.appearance = .light
            precondition(NSApp.appearance?.name == .aqua)
            try await preview(Dashboard(model: model, bundle: bundle), width: 865, height: 580, output: output)
            let menuIcons = HStack(spacing: 20) {
                Image(nsImage: ForgeMark.stopped)
                Image(nsImage: ForgeMark.running)
            }
            try await preview(menuIcons, width: 100, height: 32, output: output + ".menu.png")
            try await preview(AboutView(model: model, bundle: bundle), width: 360, height: 360, output: output + ".about.png")
            try await preview(VStack(alignment: .leading, spacing: 16) { chatGPT }.padding(22), width: 640, height: 580, output: output + ".chatgpt.png")
            try await preview(VStack(alignment: .leading, spacing: 16) { claude }.padding(22), width: 640, height: 580, output: output + ".claude.png")
            try await preview(HelpView(model: model).padding(22), width: 600, height: 500, output: output + ".help.png")
            model.appearance = .dark
            precondition(NSApp.appearance?.name == .darkAqua)
            try await preview(Dashboard(model: model, bundle: bundle), width: 865, height: 580, output: output + ".dark.png")
            try await preview(menuIcons, width: 100, height: 32, output: output + ".menu-dark.png")
            try await preview(AboutView(model: model, bundle: bundle), width: 360, height: 360, output: output + ".about-dark.png")
            model.appearance = .system
            precondition(NSApp.appearance == nil)
        }
        for iteration in 1...2 {
            model.start(port: 0)
            for _ in 1...30 {
                await model.refresh()
                if model.status?.activity?["companion"] == 1 { break }
                try await Task.sleep(for: .milliseconds(100))
            }
            precondition(model.running && model.holding && model.status?.idleTimeoutMs == 30000, model.failure)
            precondition(model.status?.build == model.settings?.build)
            if iteration == 1 {
                var opened: URL?
                let error = HelpView.openLog(in: profile) { opened = $0; return true }
                precondition(error == nil && opened?.path == profile + "/server.log")
                precondition(HelpView.openLog(in: profile) { _ in false } != nil)
                model.release()
                for _ in 1...20 {
                    await model.refresh()
                    if model.status?.idleShutdownAt != nil { break }
                    try await Task.sleep(for: .milliseconds(100))
                }
                precondition(model.running && model.status?.idleShutdownAt != nil)
            }
            await model.stop()
            precondition(model.status?.running == false && model.failure.isEmpty, model.failure)
        }
        print("Companion launch and appearance preferences, About metadata, settings, start, release, idle countdown, stop and restart passed.")
    }

    @MainActor static func preview<V: View>(_ content: V, width: CGFloat, height: CGFloat, output: String) async throws {
        let view = NSHostingView(rootView: content.frame(width: width, height: height).background(Color(nsColor: .windowBackgroundColor)))
        view.frame = NSRect(x: 0, y: 0, width: width, height: height)
        let window = NSWindow(contentRect: view.frame, styleMask: [.borderless], backing: .buffered, defer: false)
        window.contentView = view
        window.orderBack(nil)
        try await Task.sleep(for: .milliseconds(350))
        view.layoutSubtreeIfNeeded()
        let rep = view.bitmapImageRepForCachingDisplay(in: view.bounds)!
        view.cacheDisplay(in: view.bounds, to: rep)
        try rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: output))
        window.orderOut(nil)
    }
}
