import ArtificiumDesktop
import AppKit
import SwiftUI

enum ConnectionStatus: String {
    case unavailable = "Server unavailable", checking = "Checking server…", running = "Server running"
    case starting = "Starting server…", stopped = "Server stopped", unknown = "Foundry status unknown"
    case disconnected = "Foundry disconnected", requested = "Pairing requested"
    case failed = "Foundry connection failed", connected = "Foundry connected", waiting = "Waiting for Foundry"

    var message: String { rawValue }
    var value: String {
        switch self {
        case .unavailable: "Unavailable"
        case .checking: "Checking…"
        case .running: "Running"
        case .starting: "Starting…"
        case .stopped: "Stopped"
        case .unknown: "Unknown"
        case .disconnected: "Disconnected"
        case .requested: "Pairing requested"
        case .failed: "Connection failed"
        case .connected: "Connected"
        case .waiting: "Waiting for a world"
        }
    }
    var kind: FeedbackKind? {
        switch self {
        case .unavailable, .failed: .error
        case .requested: .warning
        case .running, .connected: .success
        default: nil
        }
    }
}

@MainActor final class Model: ObservableObject {
    let cli: CLI
    @Published var section = SectionID.overview
    @Published var confirmStop = false
    private let welcomeKey: String
    @Published var dismissedWelcome: Bool {
        didSet { defaults.set(dismissedWelcome, forKey: welcomeKey) }
    }
    var showWelcome: Bool {
        waitingForFoundry && !dismissedWelcome && (status?.bridge?.paired ?? []).isEmpty
            && (status?.activity?["stdio"] ?? 0) == 0
    }

    private let openDocument: (URL) -> Bool

    func openGuide() {
        if !openDocument(cli.root.appendingPathComponent("dist/module/setup.html")) {
            failure = "Couldn’t open the setup guide. See Help for pairing instructions."
        }
    }
    var didLaunch = false
    @Published var settings: Settings?
    @Published var status: Status? {
        didSet {
            if !dismissedWelcome, status?.bridge?.connected == true || (status?.activity?["stdio"] ?? 0) > 0 {
                dismissedWelcome = true
            }
        }
    }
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
    private let child = ServerSupervisor(shutdown: .cooperative(deadline: 4))
    private var delayed = false
    private var stopReceipt = StopReceipt()
    private var polling = false
    var running: Bool { status?.running == true }
    var editable: Bool { !running && !holding && !busy && status != nil }
    var changed: Bool { settings.map { preferences != Preferences($0) } ?? false }
    var canStart: Bool { editable && !changed }
    var waitingForFoundry: Bool {
        running && status?.bridge?.connected != true && status?.bridge?.pending == nil && status?.bridge?.issue == nil
    }
    var connectedOrigin: String? {
        guard let bridge = status?.bridge, bridge.connected else { return nil }
        return bridge.paired?.first { $0.id == bridge.id }?.origin
    }
    var serverStatus: ConnectionStatus {
        guard let status else { return statusFailed ? .unavailable : .checking }
        if status.running { return .running }
        return holding ? .starting : .stopped
    }
    var foundryStatus: ConnectionStatus {
        guard let status else { return .unknown }
        guard status.running else { return .disconnected }
        if status.bridge?.pending != nil { return .requested }
        if status.bridge?.issue != nil { return .failed }
        return status.bridge?.connected == true ? .connected : .waiting
    }
    var connectedWorld: String? {
        guard running, let bridge = status?.bridge, bridge.connected, bridge.issue == nil, let world = bridge.world else { return nil }
        return [world, bridge.system].compactMap { $0 }.joined(separator: "  ·  ")
    }

    init(_ cli: CLI, defaults: UserDefaults = .standard, serverPort: Int? = nil,
         openDocument: @escaping (URL) -> Bool = { NSWorkspace.shared.open($0) }) {
        self.openDocument = openDocument
        self.serverPort = serverPort
        self.cli = cli
        self.defaults = defaults
        // The registration pin identifies both the checkout and the selected profile.
        let pin = cli.registration.args[5]
        welcomeKey = "dismissedWelcome." + pin
        dismissedWelcome = defaults.bool(forKey: welcomeKey)
        autoStartKey = "autoStart." + pin
        autoStart = defaults.object(forKey: autoStartKey) as? Bool ?? true
        launchKey = "startInMenuBar." + pin
        appearanceKey = "appearance." + pin
        appearance = Appearance(rawValue: defaults.string(forKey: appearanceKey) ?? "") ?? .system
        startInMenuBar = defaults.bool(forKey: launchKey)
        child.onChange = { [weak self] state in self?.childChanged(state) }
        child.onShutdownDelay = { [weak self] generation in
            guard let self, self.child.generation == generation else { return }
            self.delayed = true
            self.failure = "The server is still stopping. Wait for it to finish before restarting."
        }
        child.onOutput = { [weak self] generation, data in
            guard let self, self.child.state == .ready, self.child.generation == generation,
                  let pid = self.child.pid,
                  self.stopReceipt.receive(data, generation: generation, pid: pid) else { return }
            // The child waits for this reply so its exit cannot outrun the receipt.
            self.child.send(Data([1]), generation: generation)
        }
        child.confirmsExternalStop = { [weak self] generation, pid in
            self?.stopReceipt.consume(generation: generation, pid: pid) == true
        }
    }

    // Polling and reopening the window must respect Stop Server.
    func launch() async {
        guard !didLaunch else { return }
        didLaunch = true
        await update()
        if autoStart && canStart && failure.isEmpty { start() }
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
        let generation = child.generation
        polling = true
        defer { polling = false }
        do {
            let result = try await cli.read(Status.self, "status")
            guard !busy, child.generation == generation else { return }
            status = result
            if let generation, let pid = child.pid, result.running, result.pid == Int(pid),
               result.companionPid == Int(ProcessInfo.processInfo.processIdentifier),
               let build = settings?.build, result.build == build {
                child.reportReady(generation: generation)
            }
            if statusFailed { statusFailed = false; failure = "" }
        } catch {
            guard !busy, child.generation == generation else { return }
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
        await update(["configure", preferences.http ? "--http" : "--no-http"], success: "Settings saved.")
    }
    private func childChanged(_ state: ServerSupervisor.State) {
        holding = child.pid != nil
        guard !holding else { return }
        stopReceipt = StopReceipt()
        statusFailed = false
        if state == .failed {
            switch child.failure {
            case .exited(0), .signalled:
                failure = "The server stopped unexpectedly. Check any pending changes before retrying."
            case .exited(let code): failure = Notice.startupFailure(code)
            default: failure = Notice.startupFailure(28)
            }
        } else if delayed {
            failure = ""
            message = "Server stopped."
        }
        delayed = false
        Task { await refresh() }
    }

    func start() {
        guard child.pid == nil, canStart else { return }
        message = ""
        failure = ""
        do {
            let owner = String(ProcessInfo.processInfo.processIdentifier)
            let p = try cli.process(["companion-server", "--owner-pid", owner] +
                                    (serverPort.map { ["--port", String($0)] } ?? []))
            guard let node = p.executableURL, let args = p.arguments, let root = p.currentDirectoryURL else {
                failure = Notice.startupFailure(28)
                return
            }
            var environment = p.environment ?? ProcessInfo.processInfo.environment
            environment["CONCORDIUM_STOP_RECEIPT"] = "1"
            child.start(executable: node, arguments: args, directory: root, environment: environment,
                        standardError: .nullDevice)
            guard let generation = child.generation else { return }
            Task {
                while child.generation == generation && child.state == .starting {
                    try? await Task.sleep(for: .milliseconds(150))
                    guard child.generation == generation else { return }
                    await refresh()
                }
            }
        } catch { failure = Notice.failure(error, action: "companion-server") }
    }
    func release() { child.stop() }

    func stop() async {
        guard !busy else { return }
        if let generation = child.generation {
            guard child.state != .stopping && child.state != .failing else { return }
            busy = true
            child.stop()
            while child.generation == generation && !delayed {
                try? await Task.sleep(for: .milliseconds(50))
            }
            busy = false
            guard child.state == .stopped else { return }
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
            panel.nameFieldStringValue = "Concordium"
            panel.message = "Close open files first. Concordium moves Campaigns and any shared System Rules and Assets folders, verifying the copies before removing the originals. Other folders stay in place."
            panel.prompt = "Move Workspace"
        } else {
            let picker = NSOpenPanel()
            picker.canChooseDirectories = true
            picker.canChooseFiles = false
            picker.canCreateDirectories = true
            picker.message = "Choose the folder containing Campaigns and optional System Rules and Assets folders. Concordium creates Campaigns if missing. Your files stay where they are."
            picker.prompt = "Choose Workspace"
            panel = picker
        }
        guard panel.runModal() == .OK, let path = panel.url?.path else { return }
        Task { await update(["workspace", move ? "relocate" : "select", path], success: "Workspace updated.") }
    }
}

// A single frame on the owned child’s private pipe, never a file or a PID
// observed from another checkout. Ignore malformed or trailing output.
struct StopReceipt {
    private var bytes = Data()
    private var launch: UUID?
    private var process: Int32?
    private var invalid = false

    mutating func receive(_ part: Data, generation: UUID, pid: Int32) -> Bool {
        guard !invalid else { return false }
        let expected = Data("stop \(pid)\n".utf8)
        if launch == nil { launch = generation; process = pid }
        guard launch == generation, process == pid, part.count <= expected.count - bytes.count else {
            invalid = true
            return false
        }
        bytes.append(part)
        invalid = !expected.starts(with: bytes)
        return !invalid && bytes == expected
    }

    mutating func consume(generation: UUID, pid: Int32) -> Bool {
        defer { invalid = true }
        return !invalid && launch == generation && process == pid && bytes == Data("stop \(pid)\n".utf8)
    }
}
