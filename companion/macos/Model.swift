import AppKit
import SwiftUI

@MainActor final class Model: ObservableObject {
    let cli: CLI
    var didLaunch = false
    @Published var settings: Settings?
    @Published var status: Status?
    @Published var preferences = Preferences()
    @Published var startInMenuBar: Bool {
        didSet { defaults.set(startInMenuBar, forKey: launchKey) }
    }
    @Published var appearance: Appearance {
        didSet {
            defaults.set(appearance.rawValue, forKey: appearanceKey)
            NSApp?.appearance = appearance.native
        }
    }
    private let appearanceKey: String
    private let defaults: UserDefaults
    private let launchKey: String
    @Published var busy = false
    @Published var message = ""
    @Published var failure = ""
    @Published var holding = false
    private var input: FileHandle?
    private var process: Process?
    private var polling = false
    var running: Bool { status?.running == true }
    var editable: Bool { !running && !busy && status != nil }
    var changed: Bool { settings.map { preferences != Preferences($0) } ?? false }
    var statusMessage: String {
        guard let status else { return failure.isEmpty ? "Checking server…" : "Server unavailable" }
        if !status.running { return holding ? "Starting server…" : "Server stopped" }
        if let world = status.bridge?.world { return world + "  ·  " + (status.bridge?.system ?? "") }
        return status.bridge?.issue == nil ? "Waiting for Foundry" : "Couldn’t connect to Foundry"
    }

    init(_ cli: CLI, defaults: UserDefaults = .standard) {
        self.cli = cli
        self.defaults = defaults
        // The registration pin identifies both the checkout and the selected profile.
        let pin = cli.registration.args[5]
        launchKey = "startInMenuBar." + pin
        appearanceKey = "appearance." + pin
        appearance = Appearance(rawValue: defaults.string(forKey: appearanceKey) ?? "") ?? .system
        startInMenuBar = defaults.bool(forKey: launchKey)
    }

    private var statusFailed = false
    func refresh() async {
        if busy || polling { return }
        polling = true
        defer { polling = false }
        do {
            let result = try await cli.read(Status.self, "status")
            guard !busy else { return }
            status = result
            if statusFailed { statusFailed = false; failure = "" }
        } catch {
            guard !busy else { return }
            status = nil
            statusFailed = true
            failure = Notice.failure(error, action: "status")
        }
    }
    func update(_ args: [String] = [], success: String = "") async {
        guard !busy else { return }
        busy = true
        defer { busy = false }
        message = ""
        failure = ""
        statusFailed = false
        let keepEdits = (args.first == "workspace" || args.first == "stop") && changed
        var action = args.first ?? "settings"
        do {
            if !args.isEmpty { _ = try await cli.run(args) }
            action = "settings"
            let prefs = try await cli.read(Settings.self, "settings")
            settings = prefs
            if !keepEdits { preferences = Preferences(prefs) }
            action = "status"
            status = try await cli.read(Status.self, "status")
            message = success
        } catch {
            if action == "status" { status = nil; statusFailed = true }
            failure = Notice.failure(error, action: action)
        }
    }
    func save() async {
        message = ""
        guard let timeout = preferences.timeout else { failure = Notice.time; return }
        var args = ["configure", "--idle-timeout", timeout, preferences.http ? "--http" : "--no-http"]
        if !preferences.address.isEmpty || settings?.origin.isEmpty == false {
            guard let site = preferences.site else { failure = Notice.address; return }
            args += ["--origin", site]
        }
        await update(args, success: "Settings saved.")
    }
    func start(port: Int? = nil) {
        guard process == nil, !busy else { return }
        message = ""
        failure = ""
        do {
            let p = try cli.process(["keep-alive"] + (port.map { ["--port", String($0)] } ?? []))
            let pipe = Pipe(), errors = Pipe()
            p.standardInput = pipe
            p.standardOutput = FileHandle.nullDevice
            p.standardError = errors
            p.terminationHandler = { [weak self] child in
                let text = String(decoding: errors.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self)
                Task { @MainActor in
                    guard let self, self.process === child else { return }
                    self.release()
                    if child.terminationStatus != 0 {
                        self.failure = Notice.failure(CLIError(message: text), action: "keep-alive")
                    }
                    await self.refresh()
                }
            }
            try p.run()
            input = pipe.fileHandleForWriting
            process = p
            holding = true
        } catch { failure = Notice.failure(error, action: "keep-alive") }
    }
    func release() {
        try? input?.close()
        input = nil
        process = nil
        holding = false
    }
    func stop() async {
        release()
        await update(["stop"], success: "Server stopped. Your AI app can start it again.")
    }
    func choose(move: Bool) {
        let panel: NSSavePanel
        if move {
            panel = NSSavePanel()
            panel.nameFieldStringValue = "Campaigns"
            panel.message = "Close open campaign files first. Concordium checks the copy before removing the originals."
            panel.prompt = "Move Campaigns"
        } else {
            let picker = NSOpenPanel()
            picker.canChooseDirectories = true
            picker.canChooseFiles = false
            picker.canCreateDirectories = true
            picker.message = "Connected AI apps can read and change campaigns here. Your files stay where they are."
            picker.prompt = "Choose Folder"
            panel = picker
        }
        guard panel.runModal() == .OK, let path = panel.url?.path else { return }
        Task { await update(["workspace", move ? "move" : "use", path], success: "Campaign folder updated.") }
    }
}
