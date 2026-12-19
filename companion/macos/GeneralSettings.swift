import SwiftUI

// Hover for a native tooltip, or open the same text with a click or keyboard.
struct SettingLabel: View {
    let title: String
    let tip: String
    @State private var showingTip = false

    init(_ title: String, _ tip: String) {
        self.title = title
        self.tip = tip
    }

    var body: some View {
        HStack(spacing: 5) {
            Text(title).fontWeight(.medium)
            Button { showingTip.toggle() } label: {
                Image(systemName: "info.circle").foregroundStyle(.secondary)
                    .frame(width: 18, height: 18).contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .help(tip)
            .accessibilityLabel("About \(title)")
            .accessibilityHint(tip)
            .popover(isPresented: $showingTip) {
                Text(tip).frame(width: 245, alignment: .leading).fixedSize(horizontal: false, vertical: true).padding()
            }
        }
    }
}

struct AppearancePicker: View {
    @Binding var selection: Appearance

    var body: some View {
        // Keep each hit area fixed when macOS changes the selected label's metrics.
        HStack(spacing: 2) {
            ForEach(Appearance.allCases, id: \.self) { option in
                let selected = selection == option
                Button {
                    selection = option
                } label: {
                    Text(option.label)
                        .lineLimit(1)
                        .frame(width: option == .system ? 124 : 78, height: 25)
                        .background(selected ? Color(nsColor: .controlBackgroundColor) : .clear,
                                    in: RoundedRectangle(cornerRadius: 6))
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(selected ? .isSelected : [])
            }
        }
        .padding(3)
        .background(.primary.opacity(0.1), in: RoundedRectangle(cornerRadius: 9))
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Appearance")
    }
}

struct GeneralSettings: View {
    @ObservedObject var model: Model
    let info: Settings
    @State private var advanced = false

    var body: some View {
        GroupBox {
            VStack(alignment: .leading, spacing: 12) {
                HStack {
                    SettingLabel("Start with the window closed", "To reopen the window, click the Concordium icon and choose Show Concordium.")
                    Spacer()
                    Toggle("Start with the window closed", isOn: $model.startInMenuBar).labelsHidden().toggleStyle(.switch)
                }
                Divider()
                HStack {
                    SettingLabel("Start server automatically", "Start when you open Concordium or first save a Foundry address. The server stays on until you stop it or quit the app.")
                    Spacer()
                    Toggle("Start server automatically", isOn: $model.autoStart).labelsHidden().toggleStyle(.switch)
                }
                Divider()
                HStack {
                    SettingLabel("Appearance", "System Default follows your computer’s light or dark appearance.")
                    Spacer()
                    AppearancePicker(selection: $model.appearance)
                }
                Divider()
                SettingLabel("Campaign folder", "Connected AI apps can read and change campaigns here. Choosing a folder leaves your files in place.")
                folder
                Divider()
                SettingLabel("Foundry address", "Paste the link from your Foundry game tab. Concordium saves just the site address.")
                TextField("https://game.example.com", text: $model.preferences.address)
                    .accessibilityLabel("Foundry address").textFieldStyle(.roundedBorder).disabled(!model.editable)
                Divider()
                HStack {
                    SettingLabel("Idle time before stopping", "After you quit Concordium and disconnect Foundry and your AI apps, the server waits this long before stopping. Ongoing work keeps it running.")
                    Spacer()
                    TextField("5", text: $model.preferences.amount)
                        .accessibilityLabel("Idle time").textFieldStyle(.roundedBorder)
                        .multilineTextAlignment(.trailing).frame(width: 65).disabled(!model.editable)
                    Picker("Time unit", selection: $model.preferences.unit) {
                        ForEach(IdleUnit.allCases, id: \.self) { unit in
                            Text(unit.label(for: model.preferences.amount)).tag(unit)
                        }
                    }.labelsHidden().frame(width: 106).disabled(!model.editable)
                }
            }.padding(12)
        }
        DisclosureGroup("Advanced", isExpanded: $advanced) {
            HStack {
                SettingLabel("Allow local HTTP connections", "Leave this off unless your AI app asks for HTTP. Only apps on this computer with the access key can connect.")
                Spacer()
                Toggle("Allow local HTTP connections", isOn: $model.preferences.http)
                    .labelsHidden().toggleStyle(.switch).disabled(!model.editable)
            }.padding(.vertical, 10)
        }
        HStack {
            if model.running {
                FeedbackLabel(.warning, "Stop the server to change connection or folder settings.")
            }
            Spacer()
            if model.changed {
                Button("Cancel") {
                    model.preferences = Preferences(info)
                    model.failure = ""
                }.disabled(!model.editable)
            }
            Button("Save Changes") { Task { await model.save() } }
                .buttonStyle(.borderedProminent).disabled(!model.editable || !model.changed)
        }
    }

    private var folderName: String {
        let url = URL(fileURLWithPath: info.campaignRoot)
        let userHome = ProcessInfo.processInfo.environment["HOME"] ?? FileManager.default.homeDirectoryForCurrentUser.path
        let home = URL(fileURLWithPath: userHome).resolvingSymlinksInPath().path + "/"
        let path = url.resolvingSymlinksInPath().path
        if path.hasPrefix(home) {
            return path.dropFirst(home.count).components(separatedBy: "/").joined(separator: "  ›  ")
        }
        return info.campaignRoot
    }

    private var folder: some View {
        HStack(spacing: 8) {
            Image(systemName: "folder.fill").foregroundStyle(.cyan).font(.title3)
            Text(folderName)
                .lineLimit(2).truncationMode(.middle).textSelection(.enabled).help(info.campaignRoot)
            Spacer(minLength: 4)
            Button("Choose Folder…") { model.choose(move: false) }.disabled(!model.editable)
            Menu {
                Button("Show Folder Location") {
                    NSWorkspace.shared.selectFile(info.campaignRoot, inFileViewerRootedAtPath: "")
                }.disabled(!info.configured)
                Button("Move Campaigns…") { model.choose(move: true) }.disabled(!model.editable || !info.configured)
                Button("Use Default Folder") {
                    Task { await model.update(["workspace", "reset"], success: "Default folder selected.") }
                }.disabled(!model.editable || info.campaignRoot == info.defaultRoot)
            } label: {
                Image(systemName: "ellipsis.circle")
            }.menuStyle(.borderlessButton).fixedSize().accessibilityLabel("More campaign folder options")
        }
    }
}
