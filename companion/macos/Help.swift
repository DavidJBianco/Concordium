import SwiftUI

struct HelpView: View {
    @ObservedObject var model: Model
    @State private var logError: String?

    var body: some View {
        Text("Connect Foundry").font(.headline)
        if !model.running {
            if model.changed {
                FeedbackLabel(.warning, "Save your changes in Settings first.")
            } else {
                Text("Choose Start Server at the top of any panel, then connect your AI app.")
            }
        }
        Text("Open your world as GM. Check the site, world and GM in the pairing request and enter the code from Foundry. Keep the tab open. On the left toolbar, an orange ring means waiting and a green anvil means connected. Click an outlined anvil to connect.")
        Button("Open Setup & Update Guide") {
            model.openGuide()
        }
        Divider()
        DisclosureGroup("Set up Codex") {
            Text("Choose AI Clients → Codex → Configure Automatically… and check the destination. Confirm Configure, then quit and reopen Codex. ChatGPT desktop shares this local configuration by default. To set up manually, copy the settings shown in AI Clients → Manual setup and add or replace only the Concordium entry in the file shown there.")
            Text("If you can’t find the file, use ChatGPT → Settings → MCP servers → Add server. Choose STDIO, name it concordium and enter the command and each argument separately. Restart ChatGPT.")
        }
        DisclosureGroup("Set up Claude Desktop") {
            Text("Choose AI Clients → Claude Desktop → Configure Automatically… and check the destination. Confirm Configure, then quit and reopen Claude. This covers Chat and local Code sessions. To set up manually, open Claude → Settings → Developer → Edit Config. Paste the settings shown in AI Clients → Manual setup into an empty file. In an existing file, add or replace only concordium under mcpServers.")
        }
        DisclosureGroup("Set up Claude Code") {
            Text("In AI Clients, choose Claude Code → Choose Project… and select your folder. Choose Configure Automatically… and check the project’s .mcp.json before confirming Configure. Keep local paths out of source control.")
        }
        DisclosureGroup("My AI client won’t connect") {
            Text("Start the server, select your client in AI Clients and check the settings again. Choose Configure Automatically… to review a missing entry. If you see Needs updating, choose Review Changes… and check the proposed replacement. Review Removal… lets you remove a matching entry after confirmation. After saving, reopen the client and try the test question.")
        }
        DisclosureGroup("Share campaign assets") {
            VStack(alignment: .leading, spacing: 10) {
                Link("Set up S3 in Foundry ↗", destination: URL(string: "https://foundryvtt.com/article/aws-s3/")!)
                Text("Give Foundry its own limited key. Place aws.json in Config. Keep options.json intact. In Foundry Setup, set AWS Configuration Path to aws.json. Save and restart the server.")
                Text("Check that the File Browser lists your bucket under Amazon S3. A full GM can then choose Game Settings → Concordium → Campaign Storage → S3 in Foundry. Select the bucket, enter the signing region and save.")
                Text("In Storage, choose the campaign for your connected world. Confirm the address with your provider. Select or create a local campaign, then enter your own limited key. Choose Test Bucket, then Save.")
                Text("If new uploads differ, choose Match Foundry Settings. Choose Fix Existing Files to make private assets readable by anyone with a link. Check the bucket and folder before confirming.")
                Text("Use Edit to change connection details. Leave either key field blank to keep its saved value. Remove Configuration forgets only that connection and its keys in the companion.")
            }
        }
        DisclosureGroup("My bucket won’t connect") {
            Text("No Amazon S3 tab? Check the configuration path and restart the Foundry server. If the bucket is missing, check its name and Foundry’s access. For a signature error, check the signing region and recopy the matching ID and secret. Replace a lost secret only for the affected key.")
        }
        DisclosureGroup("Set up DigitalOcean Spaces") {
            SpacesHelp(origin: model.connectedOrigin ?? "").padding(.vertical, 8)
        }
        DisclosureGroup("Foundry won’t connect") {
            Text("If Foundry is waiting for a world, enable the module and open your world as GM. Close any other connected GM tab. Allow local network access in your browser. If the anvil is orange, it will try again. If the module needs an update, follow the setup guide above.")
        }
        DisclosureGroup("The server stopped") {
            Text("Quitting Concordium stops the server. Close just the window to keep it running in the menu bar. To reconnect, choose Start Server and reopen your AI app if needed.")
        }
        Divider()
        if let info = model.settings {
            DisclosureGroup("Technical details") {
                details(info).padding(.vertical, 8)
            }
            Button("Open Server Log") {
                logError = Self.openLog(in: info.profile) { NSWorkspace.shared.open($0) }
            }
            if let logError {
                FeedbackLabel(.error, logError)
            }
        }
        AboutButton()
    }

    static func copyCompatibility(_ report: String, to board: NSPasteboard = .general) {
        board.clearContents()
        board.setString(report, forType: .string)
    }

    static func openLog(in profile: String, open: (URL) -> Bool) -> String? {
        let log = URL(fileURLWithPath: profile).appendingPathComponent("server.log")
        let files = FileManager.default
        guard files.fileExists(atPath: log.path) else {
            return "There’s no log yet. Choose Start Server first."
        }
        guard let attributes = try? files.attributesOfItem(atPath: log.path),
              attributes[.type] as? FileAttributeType == .typeRegular,
              files.isReadableFile(atPath: log.path), open(log) else {
            return "Couldn’t open server.log. Check that you can read the file."
        }
        return nil
    }

    private func details(_ info: Settings) -> some View {
        let state = model.status
        let bridge = state?.bridge
        let activity = state?.activity ?? [:]
        return VStack(alignment: .leading, spacing: 8) {
            Text("Bridge protocol \(info.protocolNumber)").font(.headline)
            Text("Server \(bridge?.serverVersion ?? "—")  ·  Build \(bridge?.serverBuildNumber.map(String.init) ?? "—")")
            Text("Module \(bridge?.moduleVersion ?? "—")  ·  Module protocol \(bridge?.moduleProtocol.map(String.init) ?? "—")")
            if let product = bridge?.moduleProductVersion, product != bridge?.moduleVersion {
                Text("Module product version \(product)")
            }
            if let bridge, bridge.connected, let system = bridge.system {
                Text([system, bridge.systemVersion].compactMap { $0 }.joined(separator: " "))
                if let version = bridge.adapterVersion {
                    Text("Adapter \(version) · \(bridge.adapterSupport ?? "unknown")")
                } else if let reason = bridge.adapterReason {
                    FeedbackLabel(.warning, "Core only. " + reason)
                }
            }
            if let report = bridge?.compatibilityReport {
                DisclosureGroup("Compatibility report") {
                    Text(report).font(.caption).textSelection(.enabled)
                    HStack {
                        Button("Run compatibility checks") { Task { await model.recheckCompatibility() } }
                        Button("Copy report") {
                            Self.copyCompatibility(report)
                        }
                    }.disabled(model.busy)
                }
            }
            if let features = bridge?.features {
                let missing = info.features.filter { !features.contains($0) }
                if missing.isEmpty {
                    FeedbackLabel(.success, "All bridge features available")
                } else {
                    FeedbackLabel(.warning, "Update the module to use " + missing.joined(separator: ", "))
                }
            }
            if let port = state?.port {
                Text("Foundry   \(model.connectedOrigin ?? "waiting")  →  127.0.0.1:\(String(port))")
                Text("Stdio \(activity["stdio"] ?? 0)   ·   GM \(activity["gm"] ?? 0)   ·   Companion \(activity["companion"] ?? 0)   ·   Operations \(activity["operations"] ?? 0)")
                if let pid = state?.pid { Text("Server process \(String(pid))") }
                if let token = state?.tokenFile {
                    Text("HTTP   http://127.0.0.1:\(String(port))/mcp\nAccess key file   " + token)
                } else { Text("MCP over HTTP disabled") }
            }
            Divider()
            Text(model.cli.installed ? "Bundled server" : "Development checkout").font(.headline)
            Text(info.cli)
            Text("Build  " + info.build.prefix(12))
            Text("Skills and references").font(.headline)
            Text(info.skills.joined(separator: "\n"))
            Text("Private profile").font(.headline)
            Text(info.profile)
        }.textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct SpacesHelp: View {
    let origin: String

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Cloud storage is optional. You can also keep game files in Foundry.")
            Link("1. Create a bucket in DigitalOcean ↗", destination: URL(string: "https://cloud.digitalocean.com/spaces/new")!)
                .font(.headline)
            Text("Choose Standard Storage and a nearby region. Keep file listing restricted. You can leave the CDN off. Review the charges before creating a bucket.")
            Text("2. Allow Foundry to load images and audio").font(.headline)
            Text("In the bucket’s Settings, add a CORS rule. Paste the origin below, select GET and HEAD, then save.")
            if origin.isEmpty {
                FeedbackLabel(.warning, "Connect the intended Foundry world to see its site address.")
            } else {
                CopyableText(title: "Origin", value: origin, font: .body.monospaced())
            }
            Text("3. Set up Foundry").font(.headline)
            Text("In Spaces → Access Keys, give Foundry a limited Read/Write/Delete key for this bucket. Follow Share campaign assets above. Use the service address for your region, such as https://nyc3.digitaloceanspaces.com, and us-east-1 for signing.")
            Text("4. Connect your companion").font(.headline)
            Text("Create a separate limited key for each GM. Check the details in Storage, paste your own key, test the bucket and save.")
            FeedbackLabel(.warning, "New Spaces connections request public reads for new uploads. Anyone with a link can open them. Keep private files elsewhere.")
            Text("The test checks listing permissions and tries to open one existing file without a key. Verify player access in Foundry separately.").foregroundStyle(.secondary)
        }.fixedSize(horizontal: false, vertical: true)
    }
}
