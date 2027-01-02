import SwiftUI
import ArtificiumUI

extension ClientSettings.State {
    var reviewTitle: String {
        switch self {
        case .missing: "Configure Automatically…"
        case .different: "Review Changes…"
        case .configured: "Review Removal…"
        }
    }
}

// Keep the destination and revision together even if another app edits the file.
struct ClientReview: Identifiable {
    let id = UUID()
    let client: ClientSettings.Client
    let project: String?
    let settings: ClientSettings
    let snippet: String?
    var action: ClientSettings.Action {
        switch settings.state {
        case .missing: .configure
        case .configured: .remove
        case .different: .replace
        }
    }
    var verb: String {
        switch settings.state {
        case .missing: "Configure"
        case .configured: "Remove"
        case .different: "Replace Existing Entry"
        }
    }
    var change: String {
        switch settings.state {
        case .missing: "Add the concordium entry"
        case .configured: "Remove only the matching concordium entry"
        case .different: "Replace the concordium entry"
        }
    }
}

struct ClientReviewSheet: View {
    let review: ClientReview
    let apply: () -> Void
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        ConfirmationPanel(title: "Review AI client settings", icon: "doc.text.magnifyingglass") {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    ClientReviewSummary(client: review.client.label,
                        scope: review.client == .project ? "Selected project" : "Current user",
                        transport: "stdio", destination: review.settings.file, change: review.change,
                        risk: review.action == .replace ? "Replaces all custom options in this entry." : nil)
                    if review.client == .project {
                        FeedbackLabel(.warning, "Project files can expose local paths through source control.")
                    }
                    if review.action != .remove {
                        Text("This client can change campaign files and act as your connected GM.")
                        if let snippet = review.snippet {
                            Text(verbatim: snippet).font(.callout.monospaced())
                                .fixedSize(horizontal: false, vertical: true).textSelection(.enabled)
                        }
                    }
                    Text("Other entries stay in place. Concordium backs up an existing settings file before changing it.")
                }.frame(maxWidth: .infinity, alignment: .leading)
            }.frame(height: 310)
        } actions: {
            Button(review.verb, role: review.action == .configure ? nil : .destructive) {
                dismiss()
                apply()
            }.disabled(review.action != .remove && review.snippet == nil)
        }
    }
}

struct AIApps: View {
    @ObservedObject var model: Model
    @State var client: ClientSettings.Client = .codex
    @State private var project: String?
    @State private var confirmation: ClientReview?
    var pasteboard: NSPasteboard = .general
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
            Task { await inspect() }
        }
    }

    @MainActor private func update(_ action: ClientSettings.Action, reviewed: ClientReview? = nil) async {
        guard !busy, client != .project || (project != nil && snippet != nil) else { return }
        busy = true
        error = ""
        defer { busy = false }
        do {
            let choice = reviewed?.client ?? client
            let directory = choice == .project ? (reviewed?.project ?? project) : nil
            let response = try await model.cli.clientSettings(action, client: choice, project: directory, review: reviewed?.settings)
            guard choice == client, choice != .project || directory == project else { return }
            settings = response
            if action != .status && response.state == .configured { model.dismissedWelcome = true }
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
                case .missing: Text("Not configured")
                }
            }
            Spacer()
            Button {
                Task { await update(.status) }
            } label: {
                Image(systemName: "arrow.clockwise")
            }.help("Check settings again").accessibilityLabel("Check settings again")
            if let settings {
                Button(settings.state.reviewTitle) {
                    confirmation = ClientReview(client: client, project: client == .project ? project : nil,
                                                settings: settings, snippet: snippet)
                }
                .buttonStyle(.borderedProminent).tint(forgeAccent)
                .help("Review the proposed change before confirming.")
            }
        }
        .disabled(busy)
        .sheet(item: $confirmation) { review in
            ClientReviewSheet(review: review) {
                Task { await update(review.action, reviewed: review) }
            }
        }
        if !error.isEmpty {
            FeedbackLabel(.error, error)
        } else if let settings, settings.changed {
            FeedbackLabel(.success, (settings.state == .configured ? "Settings saved. " : "Configuration removed. ") + "Quit and reopen \(appName) to finish.")
        }
    }

    private var instructions: String {
        switch client {
        case .project: "Use the selected project’s .mcp.json. Preserve other servers and keep local paths out of source control."
        case .desktop: "In Claude, choose Settings → Developer → Edit Config. Add “concordium” under “mcpServers” and keep your other entries. Save and restart Claude."
        case .codex: "Add the settings at the end of the file or replace only the existing Concordium entry. Save and restart your client."
        }
    }

    var body: some View {
        CompanionClientPanel(selection: Binding(get: { client }, set: { next in
            guard next != client else { return }
            settings = nil
            error = ""
            client = next
        }), clients: ClientSettings.Client.allCases,
            label: { $0.label }, busy: busy,
            hint: client == .codex ? "ChatGPT desktop shares the local Codex configuration by default." : nil,
            warning: "Only connect apps you trust. They can change your campaign files and act as GM.",
            scope: "\(scope) · concordium · stdio", question: Self.question, file: settingsFile,
            instructions: instructions, snippet: snippet,
            copy: { CopyableText.copy($0, to: pasteboard) }) {
            if !model.running {
                FeedbackLabel(.warning, "Choose Start Server before reopening your AI app. Keep Concordium running while you use it.")
            }
            if client == .project {
                if snippet == nil {
                    FeedbackLabel(.error, "Claude Code would expand a variable in the launch path. Choose a different installation path.")
                } else {
                    Button("Choose Project…", action: chooseProject).disabled(busy)
                    FeedbackLabel(.warning, "Project settings may be shared through source control. Review local paths before sharing.")
                }
            }
            if client != .project || (project != nil && snippet != nil) { configuration }
        }
        .tint(forgeAccent)
        .task(id: client) { await inspect() }
    }

    @MainActor private func inspect() async {
        error = ""
        settings = nil
        await update(.status)
    }
}

struct CopyableText: View {
    let title: String
    let value: String
    var font: Font = .body
    @State private var feedback: BriefFeedback?

    var body: some View {
        GroupBox {
            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    Text(title).font(.headline)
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
