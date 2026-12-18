import SwiftUI

struct AIApps: View {
    @ObservedObject var model: Model
    @State var claude = false

    static let question = "Use Concordium to call describe_capabilities and report the connected world and game system."

    var settingsFile: String {
        claude ? "~/Library/Application Support/Claude/claude_desktop_config.json" : "~/.codex/config.toml"
    }

    var body: some View {
        HStack {
            SettingLabel("AI app", "Choose the app you want to connect. Each app needs its own copy of these settings.")
            Spacer()
            Picker("AI app", selection: $claude) {
                Text("ChatGPT").tag(false)
                Text("Claude Desktop").tag(true)
            }.pickerStyle(.segmented).labelsHidden().frame(width: 280)
        }
        Text("Only connect apps you trust. They can change your campaign files and act as GM.")
        CopyableText(title: "File to edit", value: settingsFile,
                     font: .system(.callout, design: .monospaced),
                     tip: claude
                        ? "In Claude, choose Settings → Developer → Edit Config. Keep your other settings and add “concordium” under “mcpServers”. Save and restart Claude."
                        : "ChatGPT and Codex share this file by default. In Finder, press Shift-Command-G and paste the path. Add the settings at the end or replace the existing Concordium entry. Save and restart ChatGPT.")
            .id(settingsFile)
        CopyableText(title: "Settings", value: claude ? model.cli.json : model.cli.toml,
                     font: .system(.callout, design: .monospaced))
            .id(claude)
        CopyableText(title: "Test question", value: Self.question)
    }
}

struct CopyableText: View {
    let title: String
    let value: String
    var font: Font = .body
    var tip: String? = nil
    @State private var feedback: Feedback?

    private struct Feedback {
        let id = UUID()
        let copied: Bool
    }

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
                        feedback = Feedback(copied: Self.copy(value))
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
                    if let feedback {
                        Label(feedback.copied ? "Copied" : "Couldn’t copy",
                              systemImage: feedback.copied ? "checkmark" : "exclamationmark.triangle")
                            .font(.callout.weight(.medium))
                            .padding(.horizontal, 10).padding(.vertical, 4)
                            .background(.regularMaterial, in: Capsule())
                            .padding(.trailing, 34)
                            .allowsHitTesting(false)
                            .task(id: feedback.id) {
                                try? await Task.sleep(for: .seconds(1.5))
                                if !Task.isCancelled { self.feedback = nil }
                            }
                    }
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
