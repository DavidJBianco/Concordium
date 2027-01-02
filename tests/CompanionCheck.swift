import SwiftUI
import ArtificiumUI

@main struct CompanionCheck {
    @MainActor static func main() async throws {
        let app = Bundle.main.executableURL!.deletingLastPathComponent().appendingPathComponent("Concordium.app")
        let cli = try CLI(CommandLine.arguments[1], bundle: app)
        if CommandLine.arguments.dropFirst(2).first == "--client-settings" {
            let settings = try JSONEncoder().encode(["chatgpt": cli.toml, "claude": cli.json, "claude-code": cli.projectJSON!])
            FileHandle.standardOutput.write(settings)
            return
        }
        let suite = "dev.concordium.tests." + UUID().uuidString
        let defaults = UserDefaults(suiteName: suite)!
        defer { defaults.removePersistentDomain(forName: suite) }
        let model = Model(cli, defaults: defaults, serverPort: 0)
        if let directory = ProcessInfo.processInfo.environment["COMPANION_MENU_PREVIEW"] {
            _ = NSApplication.shared
            let icon = NSImage(contentsOf: app.appendingPathComponent("Contents/Resources/Forge.svg"))!
            let cases = [
                ("ready", #"{"running":true,"activity":{"stdio":1},"bridge":{"connected":true,"serverVersion":"test"}}"#),
                ("attention", #"{"running":true,"activity":{"stdio":0},"bridge":{"connected":false,"serverVersion":"test","pending":{"id":"test","world":"fixture","origin":"https://example.org","name":"GM"}}}"#),
                ("quick", #"{"running":true}"#),
                ("stopped", #"{"running":false}"#)
            ]
            for (state, json) in cases {
                model.status = try JSONDecoder().decode(Status.self, from: Data(json.utf8))
                for scheme in [ColorScheme.light, .dark] {
                    let navigation = MenuNavigation()
                    navigation.quick = state == "quick"
                    let view = StatusMenu(model: model, icon: icon, navigation: navigation) { _ in }
                        .environment(\.colorScheme, scheme)
                    let renderer = ImageRenderer(content: view)
                    renderer.scale = 2
                    let image = NSBitmapImageRep(cgImage: renderer.cgImage!)
                    precondition(image.pixelsWide == 568)
                    let file = state + (scheme == .dark ? "-dark.png" : "-light.png")
                    try image.representation(using: .png, properties: [:])!.write(
                        to: URL(fileURLWithPath: directory).appendingPathComponent(file))
                }
            }
            return
        }
        if CommandLine.arguments.dropFirst(2).first == "--shutdown" {
            let launch = UUID()
            var receipt = StopReceipt()
            precondition(!receipt.receive(Data("sto".utf8), generation: launch, pid: 41))
            precondition(receipt.receive(Data("p 41\n".utf8), generation: launch, pid: 41))
            var stale = receipt, wrongPID = receipt
            precondition(!stale.consume(generation: UUID(), pid: 41))
            precondition(!wrongPID.consume(generation: launch, pid: 42))
            precondition(receipt.consume(generation: launch, pid: 41))
            precondition(!receipt.consume(generation: launch, pid: 41))

            await model.update()
            let contender = Model(cli, defaults: defaults, serverPort: 0)
            await contender.update()
            for reason in ["cli", "unexpected", "signal", "write", "external-write"] {
                model.start()
                for _ in 0..<60 {
                    await model.refresh()
                    if model.running { break }
                    try await Task.sleep(for: .milliseconds(50))
                }
                guard let pid = model.status?.pid, model.holding,
                      model.status?.companionPid == Int(ProcessInfo.processInfo.processIdentifier) else {
                    preconditionFailure("Missing owned child")
                }
                switch reason {
                case "cli":
                    contender.start()
                    for _ in 0..<60 where contender.holding { try await Task.sleep(for: .milliseconds(50)) }
                    precondition(!contender.holding && contender.failure == Notice.startupFailure(21))
                    _ = try await cli.run(["stop"])
                case "unexpected": precondition(kill(Int32(pid), SIGTERM) == 0) // server handles this and exits zero
                case "signal": precondition(kill(Int32(pid), SIGKILL) == 0)
                default:
                    FileHandle.standardOutput.write(Data("\(reason)\n".utf8))
                    let command = await Task.detached { readLine() }.value
                    precondition(command == "stop")
                    if reason == "write" {
                        await model.stop()
                        precondition(model.failure.contains("still stopping"))
                    } else {
                        // The CLI has already requested shutdown. Let the ordinary
                        // four-second deadline pass without a second stop request.
                        try await Task.sleep(for: .milliseconds(4250))
                        precondition(model.failure.isEmpty, model.failure)
                    }
                    precondition(model.holding && !model.canStart)
                    model.start()
                    await model.refresh()
                    precondition(model.status?.pid == pid && model.status?.activity?["operations"] == 1)
                    FileHandle.standardOutput.write(Data("delayed\n".utf8))
                }
                for _ in 0..<100 {
                    await model.refresh()
                    if model.canStart { break }
                    try await Task.sleep(for: .milliseconds(50))
                }
                precondition(!model.holding && model.canStart)
                if reason == "unexpected" || reason == "signal" {
                    precondition(model.failure.contains("unexpectedly"), model.failure)
                } else { precondition(model.failure.isEmpty, model.failure) }
            }
            model.start()
            precondition(model.holding)
            await model.stop()
            precondition(model.canStart && model.failure.isEmpty)
            return
        }
        if CommandLine.arguments.dropFirst(2).first == "--storage" {
            precondition(ProcessInfo.processInfo.environment["NODE_OPTIONS"]?.hasSuffix("/spaces-connection.mjs") == true)
            var form = BucketConnection(campaign: "Harbor", bucket: "test-harbor", region: "us-east-1",
                                       accessKeyId: "limited-id", secretAccessKey: "hidden-secret")
            form.endpoint = "https://nyc3.digitaloceanspaces.com"
            let input = try JSONEncoder().encode(form)
            _ = try await cli.run(["storage", "test-bucket"], input: input)
            await model.update()
            precondition(model.settings?.libraries.isEmpty == true)
            await model.update(["storage", "connect-bucket"], success: "Bucket saved.", input: input)
            precondition(model.message == "Bucket saved." && model.settings?.libraries.count == 1, model.failure)
            let saved = model.settings!.libraries[0]
            precondition(saved.campaign == form.campaign && saved.bucket == form.bucket && saved.region == "nyc3")
            precondition(saved.providerName == "DigitalOcean Spaces" && !saved.publicUploads)
            let result = try await cli.run(["storage", "test", saved.campaign])
            let delivery = try JSONDecoder().decode(BucketTest.self, from: result)
            precondition(delivery.delivery == "not tested")
            var edit = BucketConnection.saved(saved)
            precondition(edit.problem == nil && edit.region == "us-east-1")
            precondition(edit.accessKeyId.isEmpty && edit.secretAccessKey.isEmpty)
            precondition(!edit.needsConfirmation(saved))
            edit.endpoint = "https://different.example"
            precondition(edit.needsConfirmation(saved))
            edit.endpoint = saved.endpoint
            edit.publicUploads = true
            precondition(edit.differences(from: .saved(saved)).map(\.0) == ["New uploads"])
            let world = BucketDraft(device: "one", form: edit)
            precondition(world.currentLibrary([saved], hint: nil)?.revision == saved.revision)
            var different = world
            different.form.campaign = ""
            different.form.bucket = "elsewhere"
            precondition(different.currentLibrary([saved], hint: nil) == nil)
            precondition(different.currentLibrary([saved], hint: saved.campaign)?.campaign == saved.campaign)
            let denied = BucketTest(delivery: "denied", sampleFile: "map #1.webp")
            precondition(denied.message.contains("map #1.webp"))
            let editInput = try JSONEncoder().encode(edit)
            _ = try await cli.run(["storage", "test-bucket"], input: editInput)
            await model.update(["storage", "connect-bucket"], success: "Saved", input: editInput)
            let updated = model.settings!.libraries[0]
            precondition(updated.publicUploads && updated.revision != saved.revision, model.failure)
            let repair = FileAccessRepair(updated, scope: .bucket)
            await repair.run(cli)
            precondition(repair.finished && repair.checked == 63 && repair.fixed == 62 && repair.alreadyPublic == 1, repair.interruption)
            precondition(repair.issues.isEmpty && repair.interruption.isEmpty)
            let cancelled = FileAccessRepair(updated, scope: .bucket)
            cancelled.stopping = true
            await cancelled.run(cli)
            precondition(cancelled.finished && cancelled.checked == 0 && !cancelled.interruption.isEmpty)
            if let output = ProcessInfo.processInfo.environment["COMPANION_PREVIEW"] {
                _ = NSApplication.shared
                try await preview(RepairProgress(cli: cli, job: repair), width: 530, height: 300, output: output + ".repair.png")
                let paired = #"{"running":true,"activity":{"stdio":1,"http":0,"operations":0},"build":"test","bridge":{"connected":true,"id":"one","world":"harbor","serverVersion":"test","storageState":"missing","library":{"provider":"s3","bucket":"test-harbor","region":"us-east-1","endpoint":"https://nyc3.digitaloceanspaces.com","objectPublicRead":false}}}"#
                model.status = try JSONDecoder().decode(Status.self, from: Data(paired.utf8))
                try await preview(VStack(alignment: .leading, spacing: 16) {
                    StorageView(model: model, info: model.settings!)
                }.padding(22), width: 600, height: 620, output: output + ".summary.png")
                for scheme in [ColorScheme.light, .dark] {
                    let confirmation = RepairConfirmation(bucket: updated.bucket, folder: scheme == .dark ? "harbor-adventures" : "") { _ in
                        preconditionFailure("Opening the confirmation must never start a repair")
                    }
                    try await preview(confirmation.environment(\.colorScheme, scheme), width: 510, height: scheme == .dark ? 370 : 310,
                                      output: output + (scheme == .light ? ".confirm.png" : ".confirm-dark.png"))
                    let sample = VStack(alignment: .leading, spacing: 14) {
                        BucketSummary(cli: cli, library: saved, edit: {}, remove: {}) { EmptyView() }
                        FeedbackLabel(.warning, "Stop the server to save.")
                        FeedbackLabel(.error, "Check that the key has access to this bucket.")
                    }.padding(22).background(.background).environment(\.colorScheme, scheme)
                    try await preview(sample, width: 560, height: 440,
                                      output: output + (scheme == .light ? ".feedback.png" : ".feedback-dark.png"))
                }
            }
            let removal = try JSONEncoder().encode(["campaign": saved.campaign, "revision": updated.revision])
            await model.update(["storage", "remove-bucket"], input: removal)
            precondition(model.settings!.libraries.isEmpty, model.failure)
            print("Companion tested, saved, retested, edited and removed a simulated Spaces connection.")
            return
        }
        precondition(BriefFeedback.copy(true).kind == .success && BriefFeedback.copy(false).kind == .error)
        precondition(BriefFeedback.copy(true).id != BriefFeedback.copy(true).id)
        precondition(Set(FeedbackKind.allCases.map(\.symbol)).count == 3)
        for scheme in [ColorScheme.light, .dark] {
            precondition(Set(FeedbackKind.allCases.map { $0.color(in: scheme) }).count == 3)
        }
        precondition(!model.startInMenuBar && model.appearance == .system)
        precondition(model.autoStart)
        precondition(SectionID.allCases == [.overview, .general, .apps, .worlds, .storage, .help])
        precondition(ClientSettings.Client.allCases.map(\.label) == ["Codex", "Claude Desktop", "Claude Code"])
        precondition(model.section == .overview && !model.dismissedWelcome)
        var document: URL?
        let opener = Model(cli, defaults: defaults, openDocument: { document = $0; return false })
        opener.openGuide()
        precondition(document == cli.root.appendingPathComponent("dist/module/setup.html"))
        precondition(opener.failure.contains("setup guide"))
        model.dismissedWelcome = true
        precondition(Model(cli, defaults: defaults).dismissedWelcome)
        model.dismissedWelcome = false
        precondition(ConnectionStatus.running.value == "Running" && ConnectionStatus.connected.value == "Connected")
        precondition(ActivitySummary(nil).sessions == "Unavailable")
        let missingCounts = try JSONDecoder().decode(Status.self, from: Data(#"{"running":true}"#.utf8))
        precondition(ActivitySummary(missingCounts).sessions == "Unavailable")
        let activity = try JSONDecoder().decode(Status.self, from: Data(
            #"{"running":true,"http":true,"activity":{"stdio":1,"operations":2,"http":3}}"#.utf8))
        let summary = ActivitySummary(activity)
        precondition(summary.sessions == "1 stdio session")
        precondition(summary.detail == "3 open HTTP requests · 2 operations in progress")
        for (state, action, title, confirmation) in [
            (ClientSettings.State.missing, ClientSettings.Action.configure, "Configure Automatically…", "Configure"),
            (.configured, .remove, "Review Removal…", "Remove"),
            (.different, .replace, "Review Changes…", "Replace Existing Entry")
        ] {
            let settings = ClientSettings(revision: "review", state: state, file: "Project/.mcp.json", changed: false)
            let review = ClientReview(client: .project, project: "Project", settings: settings, snippet: cli.projectJSON)
            precondition(state.reviewTitle == title && review.verb == confirmation)
            precondition(review.action == action && review.settings.revision == "review")
        }
        model.autoStart = false
        precondition(!Model(cli, defaults: defaults).autoStart)
        model.appearance = .dark
        precondition(Model(cli, defaults: defaults).appearance == .dark)
        model.startInMenuBar = true
        precondition(Model(cli, defaults: defaults).startInMenuBar)
        let other = try CLI(CommandLine.arguments[1].replacingOccurrences(of: cli.registration.args[5], with: "other"), bundle: app)
        let independent = Model(other, defaults: defaults)
        precondition(independent.autoStart && !independent.startInMenuBar && independent.appearance == .system)
        model.appearance = .light
        precondition(Model(cli, defaults: defaults).appearance == .light)
        model.appearance = .system
        precondition(Model(cli, defaults: defaults).appearance == .system && model.appearance.native == nil)
        model.startInMenuBar = false
        precondition(!Model(cli, defaults: defaults).startInMenuBar)
        let bundle = Bundle(url: app)!
        precondition(bundle.infoDictionary?["CFBundleShortVersionString"] as? String != nil)
        precondition(bundle.infoDictionary?["NSHumanReadableCopyright"] as? String == "© 2026 David J. Bianco")
        precondition(bundle.url(forResource: "LICENSE", withExtension: "txt") != nil)
        let icon = bundle.infoDictionary?["CFBundleIconFile"] as! String
        let iconURL = bundle.resourceURL!.appendingPathComponent(icon)
        // Replacing nested files alone can leave the Dock using a cached generic icon.
        let appDate = try app.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate!
        let iconDate = try iconURL.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate!
        precondition(appDate >= iconDate, "Refresh the app bundle after generating its Dock icon.")
        let dock = NSImage(contentsOf: iconURL)!
        for size in [16, 32, 128, 256, 512, 1024] {
            precondition(dock.representations.contains { $0.pixelsWide == size && $0.pixelsHigh == size })
        }
        precondition(bundle.image(forResource: "Forge.svg") != nil)
        let installer = NSImage(contentsOf: app.deletingLastPathComponent().appendingPathComponent("Concordium-installer.png"))!
        precondition(installer.representations.first?.pixelsWide == 1024)
        for image in [ForgeMark.stopped, ForgeMark.running] {
            precondition(image.isTemplate && image.size == NSSize(width: 18, height: 18))
        }
        precondition(ForgeMark.stopped.tiffRepresentation != ForgeMark.running.tiffRepresentation)
        await model.update()
        precondition(model.editable && model.failure.isEmpty, model.failure)
        precondition(model.canStart && !model.running)
        precondition(cli.toml.contains("--environment") && cli.json.contains(cli.registration.args[5]))
        let chatGPT = AIApps(model: model)
        let claude = AIApps(model: model, client: .desktop)
        precondition(chatGPT.settingsFile == "~/.codex/config.toml")
        precondition(claude.settingsFile == "~/Library/Application Support/Claude/claude_desktop_config.json")
        // Only run configuration mutations in the disposable companion test home.
        let home = ProcessInfo.processInfo.environment["HOME"]!
        precondition(URL(fileURLWithPath: home).lastPathComponent.hasPrefix("concordium-mac-"))
        let project = home + "/Test project"
        try FileManager.default.createDirectory(atPath: project, withIntermediateDirectories: false)
        for client in ClientSettings.Client.allCases {
            let before = try await cli.clientSettings(.status, client: client, project: project)
            precondition(before.state == .missing && !before.changed && before.file.hasPrefix(home + "/"))
            let installed = try await cli.clientSettings(.configure, client: client, project: project, review: before)
            precondition(installed.state == .configured && installed.changed)
            let again = try await cli.clientSettings(.configure, client: client, project: project, review: installed)
            precondition(again.state == .configured && !again.changed)
            let removed = try await cli.clientSettings(.remove, client: client, project: project, review: again)
            precondition(removed.state == .missing && removed.changed)
        }
        let profile = model.settings!.profile
        let missing = HelpView.openLog(in: profile) { _ in preconditionFailure("No log before first startup") }
        precondition(missing?.contains("no log yet") == true)
        let original = try JSONSerialization.jsonObject(with: Data(CommandLine.arguments[1].utf8)) as! NSDictionary
        let displayed = try JSONSerialization.jsonObject(with: Data(cli.json.utf8)) as! NSDictionary
        precondition(original == displayed)
        let array = String(cli.toml.components(separatedBy: "args = ").last!)
        let arguments = try JSONDecoder().decode([String].self, from: Data(array.utf8))
        precondition(arguments == cli.registration.args)
        model.preferences.http = true
        await model.update(["workspace", "reset"])
        precondition(model.changed && model.preferences.http)
        precondition(Notice.failure(CLIError(message: "Another checkout or profile is active."), action: "status")
            .contains("Another copy"))
        precondition(Notice.connection("module")?.contains("Update") == true)
        precondition(Notice.connection(nil) == nil)
        precondition(!model.canStart)
        model.start()
        precondition(!model.holding)
        await model.save()
        precondition(!model.holding && model.canStart)
        model.preferences.http = false
        await model.save()
        model.start()
        precondition(model.holding, model.failure)
        for _ in 1...30 {
            await model.refresh()
            if model.running { break }
            try await Task.sleep(for: .milliseconds(100))
        }
        precondition(model.running && model.waitingForFoundry)
        if let output = ProcessInfo.processInfo.environment["COMPANION_PREVIEW"] {
            _ = NSApplication.shared
            precondition(model.showWelcome)
            for appearance in [Appearance.light, .dark] {
                model.appearance = appearance
                let prefix = output + "." + appearance.rawValue
                try await preview(Dashboard(model: model, bundle: bundle), width: 785, height: 525, output: prefix + ".welcome.png")
                model.dismissedWelcome = true
                precondition(!model.showWelcome)
                try await preview(Dashboard(model: model, bundle: bundle), width: 865, height: 580, output: prefix + ".returning.png")
                model.dismissedWelcome = false
                for section in SectionID.allCases.dropFirst() {
                    model.section = section
                    try await preview(Dashboard(model: model, bundle: bundle), width: 865, height: 580,
                                      output: prefix + "." + section.rawValue + ".png")
                }
                model.section = .overview
                let review = ClientReview(client: .codex, project: nil,
                    settings: ClientSettings(revision: "sample", state: .different, file: "~/.codex/config.toml", changed: false),
                    snippet: """
                    [mcp_servers.concordium]
                    command = "/Applications/Concordium.app/Contents/MacOS/node"
                    args = [
                      "/Applications/Concordium.app/Contents/Resources/dist/server/cli.mjs", "stdio",
                      "--profile", "/example/Concordium",
                      "--environment", "sample"
                    ]
                    """)
                try await preview(ClientReviewSheet(review: review) {}, width: 510, height: 460, output: prefix + ".review.png")
            }
            model.appearance = .system
        }
        await model.stop()
        model.autoStart = false
        precondition(model.settings?.configured == true, model.failure)
        precondition(model.settings?.http == false)
        precondition(!model.changed)
        precondition(model.settings?.libraries.isEmpty == true)
        var form = BucketConnection()
        precondition(form.problem?.field == .campaign && !form.publicUploads)
        form.campaign = "Harbor"
        precondition(form.problem?.field == .bucket)
        form.bucket = "test-bucket"
        form.region = "   "
        precondition(form.problem?.field == .region)
        form.region = "NYC3"
        precondition(form.problem?.field == .accessKeyId)
        form.accessKeyId = "test-only"
        precondition(form.problem?.field == .secretAccessKey)
        form.secretAccessKey = " test-only "
        precondition(form.problem?.field == .accessKeyId)
        form = BucketConnection(campaign: "Harbor", bucket: "test-bucket", region: "invalid.example",
                                accessKeyId: "test-only", secretAccessKey: "never-display-this")
        precondition(form.problem == nil)
        var draft = BucketDraft(form: form)
        precondition(!draft.tested)
        for field in [\BucketConnection.campaign, \.bucket, \.region, \.accessKeyId, \.secretAccessKey] {
            draft.tested = true
            draft.form[keyPath: field] += "x"
            precondition(!draft.tested)
        }
        draft.tested = true
        draft.form.publicUploads.toggle()
        precondition(!draft.tested)
        await model.update(["storage", "connect-spaces"], input: try JSONEncoder().encode(form))
        precondition(model.failure.contains("region code"), model.failure)
        precondition(!model.failure.contains(form.secretAccessKey))
        await model.update()
        precondition(model.settings?.libraries.isEmpty == true && model.failure.isEmpty)
        let stopped = model.status
        precondition(model.serverStatus.message == "Server stopped" && model.serverStatus.kind == nil)
        precondition(model.foundryStatus.message == "Foundry disconnected" && model.foundryStatus.kind == nil)
        precondition(model.connectedWorld == nil)
        func liveStatus(_ bridge: String) throws -> Status {
            let json = #"{"running":true,"activity":{"stdio":1,"http":0,"operations":0},"build":"\#(model.settings!.build)","bridge":{"serverVersion":"0.2.0","features":[],\#(bridge)}}"#
            return try JSONDecoder().decode(Status.self, from: Data(json.utf8))
        }
        model.status = try liveStatus(#""connected":false,"pending":{"id":"browser","origin":"https://foundry.example","name":"GM","world":"harbor"}"#)
        let menu = MenuNavigation()
        precondition(menu.commands(model) == [.pairing, .show, .settings, .clients, .quick, .help, .about, .quit])
        precondition(model.menuAttention == .pairing && !model.menuEnabled(.stop))
        menu.quick = true
        precondition(menu.commands(model) == [.back, .worlds, .storage, .stop])
        menu.move(-1, model: model)
        precondition(menu.selection == .storage)
        precondition(model.foundryStatus.message == "Pairing requested" && model.foundryStatus.kind == .warning)
        precondition(model.status?.bridge?.pending?.world == "harbor" && !model.waitingForFoundry)
        if let output = ProcessInfo.processInfo.environment["COMPANION_PREVIEW"] {
            try await preview(PairingRequest(model: model, request: model.status!.bridge!.pending!), width: 440, height: 420, output: output + ".pair.png")
        }
        let checked = try liveStatus(#""connected":true,"world":"harbor","compatibilityReport":"Adapter verified""#)
        let clipboard = NSPasteboard.withUniqueName()
        HelpView.copyCompatibility(checked.bridge!.compatibilityReport!, to: clipboard)
        precondition(clipboard.string(forType: .string) == "Adapter verified")
        clipboard.releaseGlobally()
        model.status = try liveStatus(#""connected":true,"library":{"provider":"s3","region":"test-1","bucket":"harbor"},"storageState":"missing""#)
        precondition(model.status?.bridge?.library?.bucket == "harbor")
        precondition(model.status?.bridge?.storageState == "missing")
        precondition(BucketConnection.usesPolicy(nil))
        precondition(BucketConnection.usesPolicy("https://s3.us-east-1.amazonaws.com"))
        precondition(!BucketConnection.usesPolicy("https://nyc3.digitaloceanspaces.com"))
        precondition(!BucketConnection.usesPolicy("https://objects.example"))
        var shared = BucketConnection()
        shared.bucket = "harbor"
        shared.region = "test-1"
        precondition(shared.matches(model.status!.bridge!.library!))
        shared.endpoint = "https://other.example"
        precondition(!shared.matches(model.status!.bridge!.library!))
        let inherited = try liveStatus(#""connected":true,"id":"one","world":"bay","library":{"provider":"s3","region":"test-1","bucket":"harbor","endpoint":"https://store.example","prefix":"maps","forcePathStyle":true,"objectPublicRead":true,"publicBaseUrl":"https://media.example"}"#)
        var pinned = BucketDraft.shared(inherited.bridge!)!
        precondition(pinned.current(inherited.bridge))
        precondition(pinned.form.publicUploads && pinned.form.forcePathStyle == true)
        precondition(pinned.form.publicBaseUrl == "https://media.example" && pinned.form.prefix == "maps")
        precondition(pinned.form.accessKeyId.isEmpty && pinned.form.secretAccessKey.isEmpty)
        pinned.form.secretAccessKey = "test"
        precondition(!pinned.current(nil) && !pinned.current(model.status?.bridge))
        let switched = try liveStatus(#""connected":true,"id":"one","world":"bay","library":{"provider":"s3","bucket":"other","region":"test-1"}"#)
        precondition(!pinned.current(switched.bridge))
        let otherWorld = try liveStatus(#""connected":true,"id":"two","world":"pier","library":{"provider":"s3","bucket":"harbor","region":"test-1","endpoint":"https://other.example","prefix":"maps","forcePathStyle":true,"objectPublicRead":true,"publicBaseUrl":"https://media.example"}"#)
        precondition(!pinned.current(otherWorld.bridge))
        precondition(pinned.form.endpoint == "https://store.example")
        precondition(pinned.form.secretAccessKey == "test")
        model.status = try liveStatus(#""connected":false,"issue":"module""#)
        precondition(model.menuAttention == .connection && !model.menuEnabled(.pairing))
        precondition(model.serverStatus.message == "Server running" && model.serverStatus.kind == .success)
        precondition(model.foundryStatus.message == "Foundry connection failed" && model.foundryStatus.kind == .error)
        precondition(model.connectedWorld == nil)
        if let output = ProcessInfo.processInfo.environment["COMPANION_PREVIEW"] {
            model.holding = true
            try await preview(Dashboard(model: model, bundle: bundle), width: 785, height: 525, output: output + ".recovery.png")
            model.holding = false
        }
        let connected = try liveStatus(#""connected":true,"world":"the-old-watchtower","system":"dnd5e""#)
        model.status = connected
        precondition(model.menuAttention == nil && !model.menuEnabled(.start) && model.menuEnabled(.stop))
        model.busy = true
        precondition(!model.menuEnabled(.stop))
        model.busy = false
        model.failure = "Connection error"
        precondition(model.menuAttention == .issue)
        model.failure = ""
        precondition(model.serverStatus.message == "Server running" && model.serverStatus.kind == .success)
        precondition(model.foundryStatus.message == "Foundry connected" && model.foundryStatus.kind == .success)
        precondition(model.connectedWorld == "the-old-watchtower  ·  dnd5e")
        model.status = nil
        precondition(model.foundryStatus.message == "Foundry status unknown" && model.foundryStatus.kind == nil && model.connectedWorld == nil)
        model.status = stopped
        if let output = ProcessInfo.processInfo.environment["COMPANION_PREVIEW"] {
            _ = NSApplication.shared
            let clipboard = NSPasteboard.withUniqueName()
            defer { clipboard.releaseGlobally() }
            let message = model.message
            for value in [chatGPT.settingsFile, claude.settingsFile, cli.toml, cli.json, AIApps.question] {
                precondition(CopyableText.copy(value, to: clipboard))
                precondition(clipboard.string(forType: .string) == value)
                precondition(model.message == message)
            }
            let picker = NSHostingView(rootView: CompanionAppearanceRow(selection: Binding(
                get: { model.appearance }, set: { model.appearance = $0 }
            ), system: .system, light: .light, dark: .dark))
            let size = picker.fittingSize
            for appearance in Appearance.allCases {
                model.appearance = appearance
                picker.layoutSubtreeIfNeeded()
                precondition(picker.fittingSize == size)
            }
            model.appearance = .light
            precondition(NSApp.appearance?.name == .aqua)
            try await preview(Dashboard(model: model, bundle: bundle), width: 865, height: 580, output: output)
            model.status = connected
            model.holding = true
            try await preview(Dashboard(model: model, bundle: bundle), width: 785, height: 525, output: output + ".connected.png")
            model.holding = false
            model.status = stopped
            let menuIcons = HStack(spacing: 20) {
                Image(nsImage: ForgeMark.stopped)
                Image(nsImage: ForgeMark.running)
            }
            try await preview(menuIcons, width: 100, height: 32, output: output + ".menu.png")
            try await preview(AboutView(model: model, bundle: bundle), width: 440, height: 320, output: output + ".about.png")
            try await preview(VStack(alignment: .leading, spacing: 16) { chatGPT }.padding(22), width: 640, height: 580, output: output + ".chatgpt.png")
            try await preview(VStack(alignment: .leading, spacing: 16) { claude }.padding(22), width: 640, height: 580, output: output + ".claude.png")
            try await preview(HelpView(model: model).padding(22), width: 600, height: 500, output: output + ".help.png")
            try await preview(VStack(alignment: .leading, spacing: 16) {
                StorageView(model: model, info: model.settings!)
            }.padding(22), width: 640, height: 680, output: output + ".storage.png")
            model.status = inherited
            try await preview(StorageView(model: model, info: model.settings!).padding(22),
                              width: 640, height: 680, output: output + ".inherited.png",
                              then: { model.status = otherWorld })
            model.status = stopped
            try await preview(SpacesHelp(origin: "https://foundry.example").padding(22),
                              width: 640, height: 530, output: output + ".spaces.png")
            model.appearance = .dark
            precondition(NSApp.appearance?.name == .darkAqua)
            try await preview(Dashboard(model: model, bundle: bundle), width: 865, height: 580, output: output + ".dark.png")
            try await preview(menuIcons, width: 100, height: 32, output: output + ".menu-dark.png")
            try await preview(AboutView(model: model, bundle: bundle), width: 440, height: 320, output: output + ".about-dark.png")
            model.appearance = .system
            precondition(NSApp.appearance == nil)
        }
        await model.launch()
        precondition(!model.holding && model.editable)
        model.autoStart = true
        precondition(Notice.startupFailure(21).contains("Another copy"))
        precondition(Notice.startupFailure(23).contains("Another app"))
        model.start()
        model.start()
        await model.stop()
        precondition(!model.running && !model.holding)
        for iteration in 1...2 {
            precondition(model.canStart)
            model.start()
            precondition(!model.canStart)
            for _ in 1...30 {
                await model.refresh()
                if model.status?.activity?["companion"] == 1 { break }
                try await Task.sleep(for: .milliseconds(100))
            }
            precondition(!model.canStart)
            precondition(model.running && model.holding && model.status?.pid != nil, model.failure)
            precondition(model.status?.build == model.settings?.build)
            precondition(model.serverStatus.message == "Server running" && model.serverStatus.kind == .success)
            precondition(model.foundryStatus.message == "Waiting for Foundry" && model.foundryStatus.kind == nil)
            precondition(model.connectedWorld == nil)
            if iteration == 1 {
                var opened: URL?
                let error = HelpView.openLog(in: profile) { opened = $0; return true }
                precondition(error == nil && opened?.path == profile + "/server.log")
                precondition(HelpView.openLog(in: profile) { _ in false } != nil)
                model.release()
                for _ in 1...20 {
                    await model.refresh()
                    if !model.holding && model.status?.running == false { break }
                    try await Task.sleep(for: .milliseconds(100))
                }
                precondition(model.status?.running == false)
            } else {
                await model.stop()
            }
            precondition(model.status?.running == false && model.failure.isEmpty && model.canStart, model.failure)
        }
        print("Companion launch and appearance preferences, About metadata, settings, start, shutdown on release, stop and restart passed.")
    }

    @MainActor static func preview<V: View>(_ content: V, width: CGFloat, height: CGFloat, output: String,
                                           then change: (() -> Void)? = nil) async throws {
        let view = NSHostingView(rootView: content.frame(width: width, height: height).background(Color(nsColor: .windowBackgroundColor)))
        view.frame = NSRect(x: 0, y: 0, width: width, height: height)
        let window = NSWindow(contentRect: view.frame, styleMask: [.borderless], backing: .buffered, defer: false)
        window.contentView = view
        window.orderBack(nil)
        defer { window.orderOut(nil) }
        func capture(_ path: String) async throws {
            try await Task.sleep(for: .milliseconds(350))
            view.layoutSubtreeIfNeeded()
            let rep = view.bitmapImageRepForCachingDisplay(in: view.bounds)!
            view.cacheDisplay(in: view.bounds, to: rep)
            if path.hasSuffix(".welcome.png") || path.hasSuffix(".Settings.png") {
                let light = path.hasSuffix(".light.welcome.png") || path.hasSuffix(".light.Settings.png")
                // Empty sidebar area, below navigation and above the footer.
                let background = rep.colorAt(x: rep.pixelsWide / 10, y: rep.pixelsHigh * 2 / 3)!
                precondition((background.usingColorSpace(.sRGB)!.greenComponent > 0.5) == light,
                             "Appearance and rendered sidebar disagree")
            }
            try rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: path))
        }
        try await capture(output)
        if let change {
            change()
            try await capture(output + ".switched.png")
        }
    }
}
