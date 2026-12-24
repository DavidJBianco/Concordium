import AppKit
import SwiftUI

struct ConnectionStatus: Equatable {
    let message: String
    let kind: FeedbackKind?

    init(_ message: String, _ kind: FeedbackKind? = nil) {
        self.message = message
        self.kind = kind
    }
}

@MainActor final class Model: ObservableObject {
    let cli: CLI
    var didLaunch = false
    @Published var settings: Settings?
    @Published var status: Status?
    @Published var preferences = Preferences()
    @Published var startInMenuBar: Bool {
        didSet { defaults.set(startInMenuBar, forKey: launchKey) }
    }
    @Published var autoStart: Bool {
        didSet { defaults.set(autoStart, forKey: autoStartKey) }
    }
    private let autoStartKey: String
    private let serverPort: Int?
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
    var editable: Bool { !running && !holding && !busy && status != nil }
    var changed: Bool { settings.map { preferences != Preferences($0) } ?? false }
    var canStart: Bool { editable && !preferences.address.isEmpty && !changed }
    var serverStatus: ConnectionStatus {
        guard let status else {
            return statusFailed ? ConnectionStatus("Server unavailable", .error) : ConnectionStatus("Checking server…")
        }
        if status.running { return ConnectionStatus("Server running", .success) }
        return ConnectionStatus(holding ? "Starting server…" : "Server stopped")
    }
    var foundryStatus: ConnectionStatus {
        guard let status else { return ConnectionStatus("Foundry status unknown") }
        guard status.running else { return ConnectionStatus("Foundry disconnected") }
        if status.bridge?.pending != nil { return ConnectionStatus("Open Paired Worlds", .warning) }
        if status.bridge?.issue != nil { return ConnectionStatus("Foundry connection failed", .error) }
        if status.bridge?.connected == true { return ConnectionStatus("Foundry connected", .success) }
        return ConnectionStatus("Foundry disconnected", .warning)
    }
    var connectedWorld: String? {
        guard running, let bridge = status?.bridge, bridge.connected, bridge.issue == nil, let world = bridge.world else { return nil }
        return [world, bridge.system].compactMap { $0 }.joined(separator: "  ·  ")
    }

    init(_ cli: CLI, defaults: UserDefaults = .standard, serverPort: Int? = nil) {
        self.serverPort = serverPort
        self.cli = cli
        self.defaults = defaults
        // The registration pin identifies both the checkout and the selected profile.
        let pin = cli.registration.args[5]
        autoStartKey = "autoStart." + pin
        autoStart = defaults.object(forKey: autoStartKey) as? Bool ?? true
        launchKey = "startInMenuBar." + pin
        appearanceKey = "appearance." + pin
        appearance = Appearance(rawValue: defaults.string(forKey: appearanceKey) ?? "") ?? .system
        startInMenuBar = defaults.bool(forKey: launchKey)
    }

    // Only launch and the first address save may start the server implicitly.
    // Polling and reopening the window must respect Stop Server.
    func launch() async {
        guard !didLaunch else { return }
        didLaunch = true
        await update()
        startIfConfigured()
    }
    private func startIfConfigured() {
        if autoStart, editable, settings?.origin.isEmpty == false, failure.isEmpty { start() }
    }

    private var statusFailed = false
    func recheckCompatibility() async {
        guard !busy else { return }
        busy = true
        defer { busy = false }
        failure = ""
        message = ""
        do {
            status = try await cli.read(Status.self, "compatibility")
            message = "Compatibility checks completed."
        } catch {
            status = nil
            failure = "Could not verify the GM tab. Check the connection and retry."
        }
    }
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
    func update(_ args: [String] = [], success: String = "", input: Data? = nil) async {
        guard !busy else { return }
        busy = true
        defer { busy = false }
        message = ""
        failure = ""
        statusFailed = false
        let keepEdits = ["workspace", "stop", "storage", "pair", "forget"].contains(args.first ?? "") && changed
        var action = args.first ?? "settings"
        do {
            if !args.isEmpty { _ = try await cli.run(args, input: input) }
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
        var args = ["configure", preferences.http ? "--http" : "--no-http"]
        if !preferences.address.isEmpty || settings?.origin.isEmpty == false {
            guard let site = preferences.site else { failure = Notice.address; return }
            args += ["--origin", site]
        }
        let firstAddress = settings?.origin.isEmpty == true
        await update(args, success: "Settings saved.")
        if firstAddress { startIfConfigured() }
    }
    func start() {
        guard process == nil, !running, !busy else { return }
        message = ""
        failure = ""
        do {
            let owner = String(ProcessInfo.processInfo.processIdentifier)
            let p = try cli.process(["companion-server", "--owner-pid", owner] +
                                    (serverPort.map { ["--port", String($0)] } ?? []))
            // Only this app owns the write end. Even a force quit signals EOF
            // to the server, independently of the menu and window lifecycle.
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
                        self.failure = Notice.failure(CLIError(message: text), action: "companion-server")
                    }
                    await self.refresh()
                }
            }
            try p.run()
            input = pipe.fileHandleForWriting
            process = p
            holding = true
            // Refresh the menu as soon as the child is ready, including when
            // the window is closed and regular status polling is less frequent.
            Task {
                for _ in 0..<30 {
                    guard self.process === p, !self.running else { return }
                    try? await Task.sleep(for: .milliseconds(150))
                    guard self.process === p else { return }
                    await self.refresh()
                }
            }
        } catch { failure = Notice.failure(error, action: "companion-server") }
    }
    func release() {
        try? input?.close()
        input = nil
        process = nil
        holding = false
    }
    func stop() async {
        guard !busy else { return }
        if let child = process {
            // Wait for our own server to release the profile lock before a
            // storage save or restart. Never send a second stop to a new owner.
            busy = true
            release()
            for _ in 0..<80 {
                if !child.isRunning { break }
                try? await Task.sleep(for: .milliseconds(50))
            }
            busy = false
            guard !child.isRunning else {
                failure = "The server is still stopping. Wait for it to finish before restarting."
                return
            }
            await update(success: "Server stopped.")
        } else if running {
            // A server left over from an older build has no owner pipe.
            await update(["stop"], success: "Server stopped.")
        }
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
