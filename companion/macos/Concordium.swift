import SwiftUI

enum SectionID: String, CaseIterable, Identifiable {
    case general = "General Settings", apps = "AI Apps", worlds = "Paired Worlds", storage = "Storage", help = "Help & Troubleshooting"
    var id: Self { self }
    var icon: String {
        switch self {
        case .general: "gearshape"
        case .apps: "bubble.left.and.bubble.right"
        case .worlds: "link"
        case .storage: "externaldrive.badge.icloud"
        case .help: "questionmark.circle"
        }
    }
}

#if !COMPANION_TEST
@main struct Companion: App {
    @StateObject private var model: Model
    private let menuOnly: Bool

    init() {
        do {
            #if INSTALLED
            let cli = try CLI.bundled()
            #else
            guard CommandLine.arguments.count == 2 else { throw CLIError(message: "Use npm run companion.") }
            let cli = try CLI(CommandLine.arguments[1])
            #endif
            #if COMPANION_MENU_TEST
            MenuCheck.prepare(cli)
            let model = Model(cli, serverPort: 0)
            #else
            let model = Model(cli)
            #endif
            menuOnly = model.startInMenuBar
            _model = StateObject(wrappedValue: model)
        } catch {
            #if INSTALLED
            let alert = NSAlert()
            alert.messageText = "Concordium couldn't start"
            alert.informativeText = error.localizedDescription
            alert.runModal()
            #endif
            fputs("Concordium: \(error.localizedDescription)\n", stderr)
            exit(1)
        }
    }

    var body: some Scene {
        Window("Concordium", id: "main") {
            Dashboard(model: model)
                .frame(minWidth: 785, minHeight: 525)
                .onAppear { NSApp.activate(ignoringOtherApps: true) }
                .task {
                    if model.settings != nil { await model.update() }
                    while !Task.isCancelled {
                        try? await Task.sleep(for: .seconds(2))
                        if !Task.isCancelled { await model.refresh() }
                    }
                }
        }
        .defaultSize(width: 865, height: 580)
        .restorationBehavior(.disabled)
        .defaultLaunchBehavior(menuOnly ? .suppressed : .presented)
        .commands {
            CommandGroup(replacing: .appInfo) { AboutButton() }
            CommandGroup(replacing: .appTermination) {
                Button("Quit Concordium") { MenuControls.quit(model) }.keyboardShortcut("q")
            }
        }

        Window("About Concordium", id: "about") {
            AboutView(model: model)
                .task { await model.refresh() }
        }
        .windowResizability(.contentSize)
        .restorationBehavior(.disabled)
        .defaultLaunchBehavior(.suppressed)

        MenuBarExtra {
            MenuControls(model: model)
        } label: {
            MenuIcon(model: model, menuOnly: menuOnly)
        }
    }
}

private struct MenuIcon: View {
    @ObservedObject var model: Model
    let menuOnly: Bool
    @Environment(\.openWindow) private var openWindow

    var body: some View {
        Image(nsImage: model.running ? ForgeMark.running : ForgeMark.stopped)
            .accessibilityLabel("Concordium, \(model.serverStatus.message), \(model.foundryStatus.message)")
            .onChange(of: model.status?.bridge?.pending?.id) { _, request in
                if request != nil { MenuControls.show(openWindow) }
            }
            .task {
                // Launching the executable from npm can skip the macOS open-app event.
                if !model.didLaunch {
                    NSApp.appearance = model.appearance.native
                    if !menuOnly { openWindow(id: "main") }
                    await model.launch()
                    #if COMPANION_MENU_TEST
                    Task { await MenuCheck.run(model, openWindow: openWindow) }
                    #endif
                }
                while !Task.isCancelled {
                    if !NSApp.windows.contains(where: { $0.title == "Concordium" && $0.isVisible }) {
                        await model.refresh()
                    }
                    try? await Task.sleep(for: .seconds(model.running && model.status?.bridge?.connected == true ? 8 : 2))
                }
            }
    }
}
#endif

struct AboutButton: View {
    @Environment(\.openWindow) private var openWindow
    var body: some View {
        Button("About Concordium") {
            openWindow(id: "about")
            NSApp.activate(ignoringOtherApps: true)
        }
    }
}

private struct StatusLabel: View {
    let status: ConnectionStatus

    var body: some View {
        if let kind = status.kind {
            FeedbackLabel(kind, status.message)
        } else {
            Label(status.message, systemImage: "circle").foregroundStyle(.secondary)
        }
    }
}

struct MenuControls: View {
    @ObservedObject var model: Model
    @Environment(\.openWindow) private var openWindow

    static func show(_ openWindow: OpenWindowAction) {
        openWindow(id: "main")
        NSApp.activate(ignoringOtherApps: true)
    }

    static func quit(_ model: Model) {
        // Keep the owner alive through pending work. If the cooperative
        // deadline expires, leave the delay notice visible and allow retry.
        Task {
            if model.holding { await model.stop() }
            if !model.holding { NSApp.terminate(nil) }
        }
    }

    var body: some View {
        StatusLabel(status: model.serverStatus)
        StatusLabel(status: model.foundryStatus)
        if let world = model.connectedWorld { Text(world) }
        Divider()
        Button("Show Concordium") { Self.show(openWindow) }
        Divider()
        AboutButton()
        Button("Quit Concordium") { Self.quit(model) }
    }
}

private let accent = Color(red: 0.02, green: 0.43, blue: 0.45)

extension Color {
    static func companionTint(in scheme: ColorScheme) -> Color {
        scheme == .dark ? Color(red: 0.33, green: 0.84, blue: 0.81) : accent
    }
}

struct ForgeMark: View {
    let size: CGFloat
    var bundle: Bundle = .main

    // macOS tints the template to match the menu bar. At 18 points use
    // fewer facets and keep the anvil outline when the server is stopped.
    static let stopped = menuImage(running: false)
    static let running = menuImage(running: true)

    private static func menuImage(running: Bool) -> NSImage {
        let svg = """
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18">
          <g stroke="black" stroke-linejoin="round" fill="none">
            <path d="M9.5 .5 13.5 2.8V6.7L9.5 9 5.5 6.7V2.8Z"/>
            <path d="M5.5 2.8H13.5L9.5 9Z"/>
            <path fill="\(running ? "black" : "none")" stroke-width="1.2"
              d="M1 10.7H6V10H17V11.3Q11 13.1 13.5 16L14.1 17.4H5L5.6 16Q8.1 13.5 4.5 13Q2 12.5 1 10.7Z"/>
          </g>
        </svg>
        """
        let image = NSImage(data: Data(svg.utf8))!
        image.isTemplate = true
        return image
    }

    var body: some View {
        if let mark = bundle.image(forResource: "Forge.svg") {
            Image(nsImage: mark)
                .resizable()
                .frame(width: size, height: size)
                .accessibilityHidden(true)
        }
    }
}

struct AboutView: View {
    @ObservedObject var model: Model
    var bundle: Bundle = .main

    var body: some View {
        let info = bundle.infoDictionary ?? [:]
        let version = info["ConcordiumProductVersion"] as? String ?? "—"
        let build = info["CFBundleVersion"] as? String ?? "—"
        let supported = info["ConcordiumFoundryVersions"] as? String ?? "—"
        VStack(spacing: 12) {
            ForgeMark(size: 64, bundle: bundle)
            VStack(spacing: 4) {
                Text("Concordium").font(.title.bold())
                Text("Version \(version) · Build \(build)").foregroundStyle(.secondary)
            }
            Text("Connect your AI apps to Foundry to prepare and run your games.")
                .multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true)
            Divider()
            Text("Works with Foundry VTT \(supported)").fontWeight(.medium)
            if let bridge = model.status?.bridge, bridge.connected, let module = bridge.moduleVersion {
                FeedbackLabel(.success, "Connected to module \(module)")
            } else {
                Text("No Foundry module connected").foregroundStyle(.secondary)
            }
            Divider()
            Text(info["NSHumanReadableCopyright"] as? String ?? "").foregroundStyle(.secondary)
            if let license = bundle.url(forResource: "LICENSE", withExtension: "txt") {
                Button("View MIT License") { NSWorkspace.shared.open(license) }.buttonStyle(.link)
            }
        }.padding(28).frame(width: 360).textSelection(.enabled)
    }
}

struct Dashboard: View {
    @ObservedObject var model: Model
    var bundle: Bundle = .main
    @Environment(\.colorScheme) private var colorScheme
    @State private var section: SectionID = .general
    private var tint: Color { .companionTint(in: colorScheme) }
    @State private var confirmStop = false

    var body: some View {
        HStack(spacing: 0) {
            VStack(alignment: .leading, spacing: 18) {
                HStack {
                    ForgeMark(size: 36, bundle: bundle)
                    Text("Concordium").font(.title3.bold())
                }.padding(.horizontal, 16)
                VStack(spacing: 5) {
                    ForEach(SectionID.allCases) { item in
                        Button {
                            section = item
                            model.message = ""
                        } label: {
                            HStack(spacing: 7) {
                                Image(systemName: item.icon).foregroundStyle(item == section ? Color.white : tint).frame(width: 20)
                                Text(item.rawValue).fontWeight(item == section ? .semibold : .regular)
                                Spacer(minLength: 0)
                            }
                            .padding(9)
                            .foregroundStyle(item == section ? Color.white : Color.primary)
                            .background(item == section ? accent : Color.clear, in: RoundedRectangle(cornerRadius: 8))
                            .contentShape(Rectangle())
                        }.buttonStyle(.plain).accessibilityAddTraits(item == section ? .isSelected : [])
                    }
                }.padding(.horizontal, 10)
                Spacer()
                Text("Development").font(.caption).foregroundStyle(.secondary).padding()
            }.padding(.top, 18).frame(width: 225).background(accent.opacity(0.045))
            Divider()
            VStack(alignment: .leading, spacing: 0) {
                header.padding(22)
                Divider()
                ScrollView {
                    VStack(alignment: .leading, spacing: 16) {
                        notices
                        switch section {
                        case .general:
                            if let info = model.settings { GeneralSettings(model: model, info: info) }
                        case .apps: AIApps(model: model)
                        case .worlds: PairedWorlds(model: model)
                        case .storage:
                            if let info = model.settings { StorageView(model: model, info: info) }
                        case .help: HelpView(model: model)
                        }
                    }.frame(maxWidth: .infinity, alignment: .leading).padding(22)
                }.id(section)
            }
        }
        .tint(tint)
        .sheet(item: .constant(model.status?.bridge?.pending)) { request in
            PairingRequest(model: model, request: request)
                .interactiveDismissDisabled()
        }
        .sheet(isPresented: $confirmStop) {
            ConfirmationPanel(title: "Stop the server?", icon: "power") {
                FeedbackLabel(.warning, "This disconnects Foundry and your AI apps. Wait for any changes to finish saving first.")
            } actions: {
                Button("Stop Server", role: .destructive) {
                    confirmStop = false
                    Task { await model.stop() }
                }.disabled(model.busy || !model.running)
            }
        }
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(section.rawValue).font(.title.bold())
                Spacer()
                if model.busy { ProgressView().controlSize(.small) }
                if model.running {
                    Button("Stop Server") { confirmStop = true }.disabled(model.busy)
                } else {
                    Button("Start Server") { model.start() }
                        .disabled(!model.canStart)
                        .help(model.changed
                              ? "Save your changes in General Settings first."
                              : "Start Concordium and keep it running until you stop it or quit.")
                }
            }
            HStack(spacing: 16) {
                StatusLabel(status: model.serverStatus)
                StatusLabel(status: model.foundryStatus)
                if let world = model.connectedWorld {
                    Text(world).foregroundStyle(.secondary).lineLimit(1)
                        .truncationMode(.middle).help(world).textSelection(.enabled).layoutPriority(-1)
                }
            }
        }
    }

    @ViewBuilder private var notices: some View {
        if !model.failure.isEmpty {
            FeedbackLabel(.error, model.failure)
            if model.settings == nil || model.status == nil {
                Button("Reload Settings") { Task { await model.update() } }
            }
        } else if !model.message.isEmpty {
            FeedbackLabel(.success, model.message)
        }
        if let issue = Notice.connection(model.status?.bridge?.issue) {
            FeedbackLabel(.error, issue)
        } else if model.running && !model.holding && !model.busy {
            FeedbackLabel(.warning, "This server was started outside this app. Stop it and choose Start Server here so it quits with this companion.")
        } else if let settings = model.settings, model.running && model.status?.build != settings.build {
            FeedbackLabel(.warning, Notice.restart)
        }
    }
}
