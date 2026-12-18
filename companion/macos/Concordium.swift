import SwiftUI

enum SectionID: String, CaseIterable, Identifiable {
    case general = "General Settings", apps = "AI Apps", help = "Help & Troubleshooting"
    var id: Self { self }
    var icon: String {
        switch self {
        case .general: "gearshape"
        case .apps: "bubble.left.and.bubble.right"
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
            guard CommandLine.arguments.count == 2 else { throw CLIError(message: "Use npm run companion.") }
            let model = Model(try CLI(CommandLine.arguments[1]))
            menuOnly = model.startInMenuBar
            _model = StateObject(wrappedValue: model)
        } catch {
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
                    await model.update()
                    while !Task.isCancelled {
                        try? await Task.sleep(for: .seconds(2))
                        if !Task.isCancelled { await model.refresh() }
                    }
                }
                .onDisappear { model.release() }
        }
        .defaultSize(width: 865, height: 580)
        .restorationBehavior(.disabled)
        .defaultLaunchBehavior(menuOnly ? .suppressed : .presented)
        .commands {
            CommandGroup(replacing: .appInfo) { AboutButton() }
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
            .accessibilityLabel(model.running ? "Concordium, server running" : "Concordium, server stopped")
            .task {
                // Launching the executable from npm can skip the macOS open-app event.
                if !model.didLaunch {
                    model.didLaunch = true
                    NSApp.appearance = model.appearance.native
                    if !menuOnly { openWindow(id: "main") }
                }
                while !Task.isCancelled {
                    if !NSApp.windows.contains(where: { $0.isVisible && $0.canBecomeMain }) {
                        await model.refresh()
                    }
                    try? await Task.sleep(for: .seconds(8))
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

struct MenuControls: View {
    @ObservedObject var model: Model
    @Environment(\.openWindow) private var openWindow
    var body: some View {
        Text(model.statusMessage)
        Button("Show Concordium") {
            openWindow(id: "main")
            NSApp.activate(ignoringOtherApps: true)
        }
        Divider()
        AboutButton()
        Button("Quit Concordium") { model.release(); NSApp.terminate(nil) }
    }
}

private let accent = Color(red: 0.02, green: 0.43, blue: 0.45)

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
        let version = info["CFBundleShortVersionString"] as? String ?? "—"
        let supported = info["ConcordiumFoundryVersions"] as? String ?? "—"
        VStack(spacing: 12) {
            ForgeMark(size: 64, bundle: bundle)
            VStack(spacing: 4) {
                Text("Concordium").font(.title.bold())
                Text("Version \(version) · Development").foregroundStyle(.secondary)
            }
            Text("Connect your AI apps to Foundry to prepare and run your games.")
                .multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true)
            Divider()
            Text("Works with Foundry VTT \(supported)").fontWeight(.medium)
            if let bridge = model.status?.bridge, bridge.connected, let module = bridge.moduleVersion {
                Text("Connected to module \(module)")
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
    private var tint: Color {
        colorScheme == .dark ? Color(red: 0.33, green: 0.84, blue: 0.81) : accent
    }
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
                        case .help: HelpView(model: model)
                        }
                    }.frame(maxWidth: .infinity, alignment: .leading).padding(22)
                }.id(section)
            }
        }
        .tint(tint)
        .alert("Stop the server?", isPresented: $confirmStop) {
            Button("Stop Server", role: .destructive) { Task { await model.stop() } }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("This disconnects Foundry and your AI apps. Wait for any changes to finish saving first.")
        }
    }

    private var header: some View {
        HStack {
            VStack(alignment: .leading, spacing: 6) {
                Text(section.rawValue).font(.title.bold())
                HStack {
                    Circle().fill(model.status?.bridge?.connected == true ? Color.green : model.running ? .orange : .secondary)
                        .frame(width: 9, height: 9)
                    Text(model.statusMessage).lineLimit(1).textSelection(.enabled)
                }
            }
            Spacer()
            if model.busy { ProgressView().controlSize(.small) }
            if model.running {
                if !model.holding {
                    Button("Keep Running") { model.start() }
                        .help("Keep the server on while this window is open.")
                }
                Button("Stop Server") { confirmStop = true }.disabled(model.busy)
            }
        }
    }

    @ViewBuilder private var notices: some View {
        if !model.failure.isEmpty {
            Label(model.failure, systemImage: "exclamationmark.triangle").foregroundStyle(.red)
            if model.settings == nil || model.status == nil {
                Button("Reload Settings") { Task { await model.update() } }
            }
        } else if !model.message.isEmpty {
            Label(model.message, systemImage: "checkmark.circle").foregroundStyle(.secondary)
        }
        if let issue = Notice.connection(model.status?.bridge?.issue) {
            Label(issue, systemImage: "exclamationmark.triangle")
        } else if let settings = model.settings, model.running && model.status?.build != settings.build {
            Label(Notice.restart, systemImage: "exclamationmark.triangle")
        }
    }
}
