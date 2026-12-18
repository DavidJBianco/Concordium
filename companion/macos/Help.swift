import SwiftUI

struct HelpView: View {
    @ObservedObject var model: Model
    @State private var logError: String?

    var body: some View {
        Text("Connect Foundry").font(.headline)
        if !model.running {
            HStack(spacing: 16) {
                if model.preferences.address.isEmpty || model.changed {
                    Text("Save your Foundry address and changes in General Settings first.")
                } else {
                    Text("Your AI app starts the server when it connects. To connect Foundry first, start it here.")
                }
                Spacer()
                Button("Start Server") { model.start() }
                    .disabled(!model.editable || model.preferences.address.isEmpty || model.changed || model.holding)
            }
        }
        Text("Open your game as GM, load a scene and click the plug in Token Controls. Keep the game tab open.")
        Button("Open Setup & Update Guide") {
            NSWorkspace.shared.open(model.cli.checkout.appendingPathComponent("dist/module/setup.html"))
        }
        Divider()
        DisclosureGroup("Set up ChatGPT") {
            Text("Choose AI Apps → ChatGPT. Copy the file path, press Shift-Command-G in Finder and paste it. Open the file in a text editor. Add the settings at the end or replace the existing Concordium entry. Save and restart ChatGPT.")
            Text("If you can’t find the file, use ChatGPT → Settings → MCP servers → Add server. Choose STDIO, name it concordium and enter the command and each argument separately. Restart ChatGPT.")
        }
        DisclosureGroup("Set up Claude Desktop") {
            Text("In Claude, open Settings → Developer → Edit Config. Choose AI Apps → Claude Desktop in Concordium to see the file path and settings. Paste everything into an empty file. If you already have settings, keep them and add or update the concordium entry under mcpServers. Save and restart Claude.")
        }
        DisclosureGroup("Foundry won’t connect") {
            Text("Check the address in General Settings. Close any other connected GM tab. Allow local network access in your browser and click the plug again. If the module needs an update, follow the setup guide above.")
        }
        DisclosureGroup("The server stopped") {
            Text("Reconnect your AI app or click Start Server here. Then click the plug in Foundry again. To stay connected between sessions, choose Keep Running when available and leave this window open.")
        }
        Divider()
        if let info = model.settings {
            DisclosureGroup("Technical details") {
                details(info).padding(.vertical, 8)
            }
            Button("Open Server Log") {
                logError = Self.openLog(in: info.profile) { NSWorkspace.shared.open($0) }
            }
            .alert("Can’t open the server log", isPresented: Binding(
                get: { logError != nil }, set: { if !$0 { logError = nil } }
            )) {
                Button("OK") {}
            } message: { Text(logError ?? "") }
        }
        AboutButton()
    }

    static func openLog(in profile: String, open: (URL) -> Bool) -> String? {
        let log = URL(fileURLWithPath: profile).appendingPathComponent("server.log")
        let files = FileManager.default
        guard files.fileExists(atPath: log.path) else {
            return "There’s no log yet. Start the server from Concordium or your AI app first."
        }
        guard let attributes = try? files.attributesOfItem(atPath: log.path),
              attributes[.type] as? FileAttributeType == .typeRegular,
              files.isReadableFile(atPath: log.path), open(log) else {
            return "Your Mac couldn’t open server.log. Check that you can read the file."
        }
        return nil
    }

    private func details(_ info: Settings) -> some View {
        let state = model.status
        let bridge = state?.bridge
        let activity = state?.activity ?? [:]
        return VStack(alignment: .leading, spacing: 8) {
            Text("Bridge protocol \(info.protocolNumber)").font(.headline)
            Text("Server \(bridge?.serverVersion ?? "—")  ·  Module \(bridge?.moduleVersion ?? "—")  ·  Module protocol \(bridge?.moduleProtocol.map(String.init) ?? "—")")
            if let features = bridge?.features {
                let missing = info.features.filter { !features.contains($0) }
                Text(missing.isEmpty ? "All optional features available" : "Update the module to use " + missing.joined(separator: ", "))
            }
            if let port = state?.port {
                Text("Foundry   \(state?.origin ?? "")  →  127.0.0.1:\(String(port))")
                Text("Stdio \(activity["stdio"] ?? 0)   ·   GM \(activity["gm"] ?? 0)   ·   Companion \(activity["companion"] ?? 0)   ·   Operations \(activity["operations"] ?? 0)")
                Text("Idle timeout \((state?.idleTimeoutMs ?? 0)/1000)s  ·  Shutdown \(state?.idleShutdownAt ?? "on hold")")
                if let token = state?.tokenFile {
                    Text("HTTP   http://127.0.0.1:\(String(port))/mcp\nAccess key file   " + token)
                } else { Text("MCP over HTTP disabled") }
            }
            Divider()
            Text("Development checkout").font(.headline)
            Text(info.cli)
            Text("Build  " + info.build.prefix(12))
            Text("Skills and references").font(.headline)
            Text(info.skills.joined(separator: "\n"))
            Text("Private profile").font(.headline)
            Text(info.profile)
        }.textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading)
    }
}
