import SwiftUI
import ArtificiumUI

struct GeneralSettings: View {
    @ObservedObject var model: Model
    let info: Settings
    @State private var advanced = false

    var body: some View {
        GroupBox {
            VStack(alignment: .leading, spacing: 12) {
                CompanionAppearanceRow(selection: $model.appearance, system: .system, light: .light, dark: .dark)
                Divider()
                HStack {
                    CompanionSettingLabel("Start with the window closed", "To reopen the window, click the Concordium icon and choose Show Concordium.")
                    Spacer()
                    Toggle("Start with the window closed", isOn: $model.startInMenuBar).labelsHidden().toggleStyle(.switch)
                }
                Divider()
                HStack {
                    CompanionSettingLabel("Start server automatically", "Start when you open Concordium. Quitting Concordium stops the server. Closing the window keeps it running in the menu bar.")
                    Spacer()
                    Toggle("Start server automatically", isOn: $model.autoStart).labelsHidden().toggleStyle(.switch)
                }
                Divider()
                CompanionSettingLabel(info.workspaceRoot == nil ? "Campaign folder (legacy)" : "Workspace folder",
                             "AI apps can edit Campaigns and read System Rules and Assets in a workspace. Choosing a workspace leaves your files in place.")
                folder
            }.padding(12)
        }
        DisclosureGroup("Advanced", isExpanded: $advanced) {
            HStack {
                CompanionSettingLabel("Allow local HTTP connections", "Leave this off unless your AI app asks for HTTP. Only apps on this computer with the access key can connect.")
                Spacer()
                Toggle("Allow local HTTP connections", isOn: $model.preferences.http)
                    .labelsHidden().toggleStyle(.switch).disabled(!model.editable)
            }.padding(.vertical, 10)
        }
        saveControls
    }

    private var saveControls: some View {
        HStack {
            if model.running {
                FeedbackLabel(.warning, "Stop the server to change HTTP or folder settings.")
            }
            Spacer()
            if model.changed {
                Button("Cancel") {
                    model.preferences = Preferences(info)
                    model.failure = ""
                }.disabled(!model.editable)
            }
            Button("Save Changes") { Task { await model.save() } }
                .buttonStyle(.borderedProminent).tint(forgeAccent).disabled(!model.editable || !model.changed)
        }
    }

    private var location: String { info.workspaceRoot ?? info.campaignRoot }

    private var folderName: String {
        let url = URL(fileURLWithPath: location)
        let userHome = ProcessInfo.processInfo.environment["HOME"] ?? FileManager.default.homeDirectoryForCurrentUser.path
        let home = URL(fileURLWithPath: userHome).resolvingSymlinksInPath().path + "/"
        let path = url.resolvingSymlinksInPath().path
        if path.hasPrefix(home) {
            return path.dropFirst(home.count).components(separatedBy: "/").joined(separator: "  ›  ")
        }
        return location
    }

    private var folder: some View {
        HStack(spacing: 8) {
            Image(systemName: "folder.fill").foregroundStyle(.cyan).font(.title3)
            Text(folderName)
                .lineLimit(2).truncationMode(.middle).textSelection(.enabled).help(location)
            Spacer(minLength: 4)
            Button("Choose Workspace…") { model.choose(move: false) }.disabled(!model.editable)
            Menu {
                Button("Show Folder Location") {
                    NSWorkspace.shared.selectFile(location, inFileViewerRootedAtPath: "")
                }.disabled(!info.configured)
                Button("Move Workspace…") { model.choose(move: true) }.disabled(!model.editable || !info.configured)
                Button("Use Default Folder") {
                    Task { await model.update(["workspace", "reset"], success: "Default folder selected.") }
                }.disabled(!model.editable || info.campaignRoot == info.defaultRoot)
            } label: {
                Image(systemName: "ellipsis.circle")
            }.menuStyle(.borderlessButton).fixedSize().accessibilityLabel("More workspace options")
        }
    }
}
