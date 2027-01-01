import SwiftUI

struct AIApps: View {
    @ObservedObject var model: Model
    @State var client: ClientSettings.Client = .codex
    @State private var project: String?
    @State private var confirmation: ClientSettings.Action?
    @State private var settings: ClientSettings?
    @State private var busy = false
    @State private var error = ""

    static let question = "Use Concordium to call describe_capabilities and report the connected world and game system."

    var settingsFile: String {
        if let settings { return settings.file }
        if client == .project { return project.map { $0 + "/.mcp.json" } ?? "Choose a project folder" }
        if client == .desktop { return "~/Library/Application Support/Claude/claude_desktop_config.json" }
        if let home = ProcessInfo.processInfo.environment["CODEX_HOME"], !home.isEmpty {
            return (home as NSString).appendingPathComponent("config.toml")
        }
        return "~/.codex/config.toml"
    }

    private var appName: String { client.label }
    private var scope: String { client == .project ? "Selected project" : "Current user" }
    private var snippet: String? {
        switch client {
        case .codex: return model.cli.toml
        case .desktop: return model.cli.json
        case .project: return model.cli.projectJSON
        }
    }

    private func chooseProject() {
        let panel = NSOpenPanel()
        panel.canChooseFiles = false
        panel.canChooseDirectories = true
        panel.allowsMultipleSelection = false
        if panel.runModal() == .OK, let path = panel.url?.path {
            settings = nil
            project = path
            Task { await update(.status) }
        }
    }

    @MainActor private func update(_ action: ClientSettings.Action) async {
        guard !busy, client != .project || project != nil else { return }
        busy = true
        error = ""
        defer { busy = false }
        do {
            settings = try await model.cli.clientSettings(action, client: client, project: project, review: settings)
        } catch let failure as CLIError where failure.message.hasPrefix("Concordium: ") {
            settings = nil
            error = String(failure.message.dropFirst("Concordium: ".count)).trimmingCharacters(in: .whitespacesAndNewlines)
        } catch {
            settings = nil
            self.error = "Couldn’t check the app settings. Try again or copy the settings below."
        }
    }

    @ViewBuilder private var configuration: some View {
        HStack(spacing: 12) {
            if busy {
                ProgressView().controlSize(.small)
            } else if let settings {
                switch settings.state {
                case .configured: FeedbackLabel(.success, "Configured")
                case .different: FeedbackLabel(.warning, "Needs updating")
                case .missing: Text("Not configured").foregroundStyle(.secondary)
                }
            }
            Spacer()
            Button {
                Task { await update(.status) }
            } label: {
                Image(systemName: "arrow.clockwise")
            }.help("Check settings again").accessibilityLabel("Check settings again")
            if let settings {
                if settings.state == .configured {
                    Button("Remove Configuration") { confirmation = .remove }
                        .help("Remove only Concordium’s settings from \(appName).")
                }
                if settings.state != .configured {
                    Button(settings.state == .different ? "Replace…" : "Configure") {
                        confirmation = settings.state == .different ? .replace : .configure
                    }
                        .buttonStyle(.borderedProminent)
                        .help("Add or replace Concordium’s settings with the ones shown below.")
                }
            }
        }
        .disabled(busy)
        .task(id: client) {
            error = ""
            settings = nil
            await update(.status)
        }
        .confirmationDialog("Change \(appName) settings?", isPresented: Binding(
            get: { confirmation != nil }, set: { if !$0 { confirmation = nil } }
        ), titleVisibility: .visible, presenting: confirmation) { action in
            Button(action == .remove ? "Remove" : action == .replace ? "Replace Existing Entry" : "Configure",
                   role: action == .configure ? nil : .destructive) {
                Task { await update(action) }
            }
            Button("Cancel", role: .cancel) {}
        } message: { action in
            Text("\(scope) · concordium · stdio\n\(settingsFile)\n" +
                 (action == .replace ? "This replaces a different entry, including its custom options." :
                    action == .remove ? "Remove only this exact registration." : "Add the command and arguments shown below."))
        }
        if !error.isEmpty {
            FeedbackLabel(.error, error)
        } else if let settings, settings.changed {
            FeedbackLabel(.success, (settings.state == .configured ? "Settings saved. " : "Configuration removed. ") + "Quit and reopen \(appName) to finish.")
        }
    }

    var body: some View {
        HStack {
            SettingLabel("AI app", "Choose the app you want to connect. Each app needs its own copy of these settings.")
            Spacer()
            Picker("AI app", selection: $client) {
                ForEach(ClientSettings.Client.allCases, id: \.self) { Text($0.label).tag($0) }
            }.pickerStyle(.segmented).labelsHidden().disabled(busy)
        }
        if client == .project {
            Button("Choose Project…", action: chooseProject).disabled(busy)
            FeedbackLabel(.warning, "Project settings may be shared through source control. Review local paths before sharing.")
        }
        FeedbackLabel(.warning, "Only connect apps you trust. They can change your campaign files and act as GM.")
        if !model.running {
            FeedbackLabel(.warning, "Choose Start Server before reopening your AI app. Keep Concordium running while you use it.")
        }
        Text("\(scope) · concordium · stdio").font(.callout)
        if client != .project || project != nil { configuration }
        CopyableText(title: "File to edit", value: settingsFile,
                     font: .system(.callout, design: .monospaced),
                     tip: client == .project ? "Use the selected project’s .mcp.json. Preserve other servers." : client == .desktop
                        ? "In Claude, choose Settings → Developer → Edit Config. Keep your other settings and add “concordium” under “mcpServers”. Save and restart Claude."
                        : "ChatGPT and Codex share this file by default. Open this file in a text editor. Add the settings at the end or replace the existing Concordium entry. Save and restart ChatGPT.")
            .id(settingsFile)
        if let snippet {
            CopyableText(title: "Settings", value: snippet, font: .system(.callout, design: .monospaced)).id(client)
        } else {
            FeedbackLabel(.error, "Claude Code would expand a variable in the launch path. Choose a different installation path.")
        }
        CopyableText(title: "Test question", value: Self.question)
    }
}

struct CopyableText: View {
    let title: String
    let value: String
    var font: Font = .body
    var tip: String? = nil
    @State private var feedback: BriefFeedback?

    var body: some View {
        GroupBox {
            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    if let tip {
                        SettingLabel(title, tip).font(.headline)
                    } else {
                        Text(title).font(.headline)
                    }
                    Spacer()
                    Button {
                        feedback = .copy(Self.copy(value))
                    } label: {
                        Image(systemName: "doc.on.doc")
                            .frame(width: 26, height: 26)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.borderless)
                    .accessibilityLabel("Copy " + title.lowercased())
                    .help("Copy " + title.lowercased())
                }
                .overlay(alignment: .trailing) {
                    FeedbackBadge(feedback: $feedback).padding(.trailing, 34)
                }
                Text(verbatim: value)
                    .font(font)
                    .textSelection(.enabled)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }.padding(.horizontal, 10).padding(.vertical, 6)
        }
    }

    static func copy(_ value: String, to pasteboard: NSPasteboard = .general) -> Bool {
        pasteboard.clearContents()
        return pasteboard.setString(value, forType: .string)
    }
}
