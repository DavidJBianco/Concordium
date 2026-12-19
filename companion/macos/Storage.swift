import SwiftUI

struct BucketConnection: Encodable, Equatable {
    var campaign = ""
    var bucket = ""
    var region = ""
    var accessKeyId = ""
    var secretAccessKey = ""
    var publicUploads = false
    var endpoint: String?
    var prefix: String?
    var publicBaseUrl: String?
    var forcePathStyle: Bool?

    func matches(_ world: Status.Library) -> Bool {
        guard world.provider == "s3" else { return true }
        func clean(_ value: String?) -> String {
            let text = value ?? ""
            return text.hasSuffix("/") ? String(text.dropLast()) : text
        }
        return bucket == world.bucket && region == world.region &&
            clean(prefix) == clean(world.prefix) && clean(endpoint) == clean(world.endpoint) &&
            clean(publicBaseUrl) == clean(world.publicBaseUrl) &&
            (forcePathStyle ?? false) == (world.forcePathStyle ?? false) &&
            publicUploads == (world.objectPublicRead ?? false)
    }

    enum Field: Hashable { case campaign, bucket, region, accessKeyId, secretAccessKey }

    var problem: (field: Field, message: String)? {
        func trimmed(_ text: String) -> String { text.trimmingCharacters(in: .whitespacesAndNewlines) }
        if trimmed(campaign).isEmpty { return (.campaign, "Enter your campaign folder name.") }
        if trimmed(bucket).isEmpty { return (.bucket, "Enter your bucket name.") }
        if trimmed(region).isEmpty { return (.region, "Enter the bucket’s signing region.") }
        if trimmed(accessKeyId).isEmpty { return (.accessKeyId, "Enter the access key ID from your storage provider.") }
        if trimmed(secretAccessKey).isEmpty { return (.secretAccessKey, "Enter the secret for this access key.") }
        if trimmed(accessKeyId) == trimmed(secretAccessKey) {
            return (.accessKeyId, "Both key fields match. Copy the access key ID and the secret separately.")
        }
        return nil
    }
}

struct BucketDraft {
    // Pin the displayed destination. A reconnect must never retarget typed keys.
    var device: String?
    static func shared(_ bridge: Status.Bridge) -> BucketDraft? {
        guard bridge.connected, let id = bridge.id, let library = bridge.library,
              library.provider == "s3", let bucket = library.bucket, let region = library.region else { return nil }
        let form = BucketConnection(campaign: bridge.campaign ?? "", bucket: bucket, region: region,
            publicUploads: library.objectPublicRead ?? false, endpoint: library.endpoint, prefix: library.prefix,
            publicBaseUrl: library.publicBaseUrl, forcePathStyle: library.forcePathStyle)
        return BucketDraft(device: id, form: form)
    }

    func current(_ bridge: Status.Bridge?) -> Bool {
        guard let device else { return bridge?.library?.provider != "s3" }
        guard let bridge, bridge.connected, bridge.id == device,
              let library = bridge.library, library.provider == "s3" else { return false }
        return form.matches(library)
    }

    var form = BucketConnection() {
        didSet {
            if form != oldValue {
                tested = false
                validation = ""
            }
        }
    }
    var validation = ""
    var tested = false
}

struct BucketSummary: View {
    let cli: CLI
    let library: Settings.Library
    @State private var testing = false
    @State var feedback: BriefFeedback?
    @State private var errorMessage = ""

    var body: some View {
        GroupBox {
            VStack(alignment: .leading, spacing: 12) {
                HStack {
                    Text(library.campaign).font(.title3.bold()).lineLimit(1).textSelection(.enabled).help(library.campaign)
                    Spacer()
                    if testing { ProgressView().controlSize(.small) }
                    FeedbackBadge(feedback: $feedback)
                    Button("Test Bucket") {
                        testing = true
                        feedback = nil
                        errorMessage = ""
                        Task {
                            defer { testing = false }
                            do {
                                _ = try await cli.run(["storage", "test", library.campaign])
                                feedback = .testPassed
                            } catch {
                                errorMessage = Notice.failure(error, action: "storage")
                            }
                        }
                    }.disabled(testing)
                }
                if !errorMessage.isEmpty {
                    FeedbackLabel(.error, errorMessage)
                }
                Divider()
                Grid(alignment: .leading, horizontalSpacing: 24, verticalSpacing: 12) {
                    row("Provider", library.providerName)
                    row("Bucket", library.bucket)
                    row("Region", library.region)
                    if !library.prefix.isEmpty { row("Folder", library.prefix) }
                    row("New uploads", library.publicUploads ? "Anyone with a link" :
                        (library.provider == "spaces" ? "Private by default" : "Bucket defaults"))
                    Divider()
                    row("Access key ID", "<configured>", muted: true)
                    row("Secret key", "<configured>", muted: true)
                }
            }.padding(12)
        }
    }

    private func row(_ title: String, _ value: String, muted: Bool = false) -> some View {
        GridRow {
            Text(title).fontWeight(.medium)
            Text(verbatim: value)
                .foregroundStyle(muted ? Color.secondary : Color.primary)
                .textSelection(.enabled)
        }
    }
}

struct StorageView: View {
    @ObservedObject var model: Model
    let info: Settings
    @State private var adding = false
    @State private var draft = BucketDraft()
    @FocusState private var focused: BucketConnection.Field?
    @State private var revealed: BucketConnection.Field?
    @State private var feedback: BriefFeedback?
    @State private var checking = false
    @State private var saving = false
    @State private var restart = false

    private func optional(_ path: WritableKeyPath<BucketConnection, String?>) -> Binding<String> {
        Binding(get: { draft.form[keyPath: path] ?? "" }, set: { value in
            draft.form[keyPath: path] = value.isEmpty ? nil : value
        })
    }

    private var sharedDraft: BucketDraft? {
        model.status?.bridge.flatMap(BucketDraft.shared)
    }

    private func load(_ shared: BucketDraft) {
        revealed = nil
        feedback = nil
        draft = shared
        adding = true
    }

    var body: some View {
        if let bridge = model.status?.bridge, let library = bridge.library {
            if library.provider == "filepicker" {
                Text("This world uses Foundry files.").font(.headline)
            } else {
                Text(verbatim: (bridge.world ?? "This world") + " uses " + (library.bucket ?? "") + "/" + (library.prefix ?? "")).font(.headline)
                switch bridge.storageState {
                case "ready": FeedbackLabel(.success, "Shared bucket connected")
                case "checking": Text("Checking your bucket access…")
                default:
                    FeedbackLabel(.warning, "Shared files are unavailable. Check the address with your GM and enter your own keys.")
                }
                if let shared = sharedDraft, !adding || !draft.current(bridge) {
                    Button(bridge.storageState == "ready" && !adding ? "Replace My Keys…" : "Use World Details") {
                        load(shared)
                    }.disabled(checking || saving || model.busy)
                }
            }
        }
        if info.libraries.isEmpty || adding {
            connection
                .onAppear { if !adding, let shared = sharedDraft { load(shared) } }
                .onChange(of: sharedDraft?.device) { _, _ in
                    if !adding, draft.form == BucketConnection(), let shared = sharedDraft { load(shared) }
                }
        } else {
            ForEach(info.libraries, id: \.campaign) { library in
                BucketSummary(cli: model.cli, library: library)
            }
            if sharedDraft == nil {
                HStack {
                    Spacer()
                    Button("Enter Bucket Details…") {
                        model.failure = ""
                        model.message = ""
                        adding = true
                    }.disabled(model.busy)
                }
            }
        }
    }

    @ViewBuilder private func detail(_ name: String, _ value: String) -> some View {
        GridRow {
            Text(name).fontWeight(.medium)
            Text(verbatim: value).textSelection(.enabled)
        }
    }

    private var connection: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("Connect an S3-compatible bucket").font(.title3.bold())
            GroupBox {
                Grid(alignment: .leading, horizontalSpacing: 14, verticalSpacing: 12) {
                    GridRow {
                        SettingLabel("Campaign", "Use the exact folder name of the campaign that will use this bucket.")
                        TextField("Campaign name", text: $draft.form.campaign)
                            .focused($focused, equals: .campaign)
                    }
                    if draft.device != nil {
                        detail("Bucket", draft.form.bucket)
                        detail("Signing region", draft.form.region)
                        detail("Service address", draft.form.endpoint ?? "https://s3.\(draft.form.region).amazonaws.com")
                        detail("Bucket folder", draft.form.prefix.flatMap { $0.isEmpty ? nil : $0 } ?? "Whole bucket")
                        if let address = draft.form.publicBaseUrl { detail("Public address", address) }
                        if draft.form.forcePathStyle == true { detail("Bucket in path", "Yes") }
                        detail("New uploads", draft.form.publicUploads ? "Anyone with a link" : "Bucket defaults")
                    } else {
                        GridRow {
                            SettingLabel("Bucket", "Copy just the bucket name from your storage provider.")
                            TextField("Bucket name", text: $draft.form.bucket)
                                .focused($focused, equals: .bucket)
                        }
                        GridRow {
                            SettingLabel("Signing region", "Use the signing region specified by your provider.")
                            TextField("Enter region code", text: $draft.form.region)
                                .focused($focused, equals: .region)
                        }
                        GridRow {
                            SettingLabel("Service address", "Check this address with your provider before testing. Leave blank for standard S3.")
                            TextField("https://…", text: optional(\.endpoint))
                        }
                        GridRow {
                            SettingLabel("Bucket folder", "Only use files under this folder. Leave blank for the whole bucket.")
                            TextField("Optional", text: optional(\.prefix))
                        }
                        GridRow {
                            SettingLabel("Public address", "Custom address for the bucket, without the folder. Leave blank to use the service address.")
                            TextField("Optional", text: optional(\.publicBaseUrl))
                        }
                        GridRow {
                            SettingLabel("Bucket in path", "Turn on if your provider puts the bucket name after the first slash in the address.")
                            Toggle("Bucket in path", isOn: Binding(get: { draft.form.forcePathStyle ?? false }, set: { draft.form.forcePathStyle = $0 })).labelsHidden()
                        }
                    }
                    GridRow {
                        SettingLabel("Access key ID", "Use the limited key for this bucket. Never paste keys into a chat.")
                        keyField("Access key ID", text: $draft.form.accessKeyId, field: .accessKeyId)
                    }
                    GridRow {
                        SettingLabel("Secret key", "Concordium saves both parts in your private settings file on this computer.")
                        keyField("Secret key", text: $draft.form.secretAccessKey, field: .secretAccessKey)
                    }
                }.textFieldStyle(.roundedBorder).padding(10)
            }
            if draft.device == nil {
                HStack {
                    SettingLabel("Let anyone with a link open new uploads", "This applies to new uploads from Concordium, including files used only in GM notes. Existing files keep their permissions.")
                    Spacer()
                    Toggle("Public links for new uploads", isOn: $draft.form.publicUploads).labelsHidden().toggleStyle(.switch)
                }
            } else if !draft.current(model.status?.bridge) && !saving {
                FeedbackLabel(.warning, "The world or bucket changed. Reconnect and choose Use World Details.")
            }
            if draft.form.publicUploads {
                FeedbackLabel(.warning, "Public links also work outside Foundry, even for images in GM notes.")
            }
            if !draft.validation.isEmpty {
                FeedbackLabel(.error, draft.validation)
            }
            if model.running {
                Text("Saving restarts the server.").foregroundStyle(.secondary)
            } else if model.status == nil {
                Text("Waiting for server status…").foregroundStyle(.secondary)
            }
            HStack {
                if !info.libraries.isEmpty {
                    Button("Cancel") {
                        revealed = nil
                        draft = BucketDraft()
                        adding = false
                        model.failure = ""
                    }
                }
                Spacer()
                if draft.tested { FeedbackBadge(feedback: $feedback) }
                if checking { ProgressView().controlSize(.small) }
                Button("Test Bucket") { submit(save: false) }.disabled(!draft.current(model.status?.bridge))
                Button(saving ? "Saving…" : "Save") {
                    if model.running { restart = true } else { submit(save: true) }
                }
                    .buttonStyle(.borderedProminent)
                    .disabled(model.status == nil || !draft.tested || !draft.current(model.status?.bridge))
            }
        }.disabled(model.busy || checking || saving)
        .alert("Save and restart?", isPresented: $restart) {
            Button("Save and Restart") { submit(save: true) }
            Button("Cancel", role: .cancel) {}
        } message: { Text("This disconnects Foundry and your AI apps. Finish any work in progress first.") }
        .onReceive(NotificationCenter.default.publisher(for: NSApplication.willResignActiveNotification)) { _ in
            revealed = nil
        }
        .onDisappear { revealed = nil }
    }

    private func submit(save: Bool) {
        guard !checking, !saving, !model.busy, !save || (draft.tested && model.status != nil) else { return }
        revealed = nil
        model.message = ""
        model.failure = ""
        draft.tested = false
        feedback = nil
        if let problem = draft.form.problem {
            draft.validation = problem.message
            focused = problem.field
            return
        }
        if !draft.current(model.status?.bridge) {
            draft.validation = "These details differ from the world’s bucket. Select Use World Details and check the service address."
            return
        }
        guard let input = try? JSONEncoder().encode(draft.form) else {
            draft.validation = "Couldn’t read the form. Check your entries and try again."
            return
        }
        draft.validation = ""
        saving = save
        checking = !save
        Task {
            defer { checking = false; saving = false }
            if save {
                let resume = model.running
                if resume {
                    await model.stop()
                    guard !model.running && model.failure.isEmpty else { return }
                }
                await model.update(["storage", "connect-bucket"], success: "Bucket saved.", input: input)
                defer { if resume { model.start() } }
                if !model.message.isEmpty {
                    draft = BucketDraft()
                    adding = false
                } else if model.status != nil && !model.failure.isEmpty {
                    draft.validation = model.failure
                    model.failure = ""
                }
            } else {
                do {
                    _ = try await model.cli.run(["storage", "test-bucket"], input: input)
                    draft.tested = true
                    feedback = .testPassed
                } catch {
                    draft.validation = Notice.failure(error, action: "storage")
                }
            }
        }
    }

    private func keyField(_ title: String, text: Binding<String>, field: BucketConnection.Field) -> some View {
        let visible = revealed == field
        let action = (visible ? "Hide " : "Show ") + (field == .accessKeyId ? "access key ID" : "secret key")
        return HStack(spacing: 6) {
            Group {
                if visible {
                    TextField(title, text: text)
                        .autocorrectionDisabled()
                } else {
                    SecureField(title, text: text)
                }
            }
            .focused($focused, equals: field)
            Button {
                revealed = visible ? nil : field
            } label: {
                Image(systemName: visible ? "eye.slash" : "eye")
                    .frame(width: 26, height: 26)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.borderless)
            .accessibilityLabel(action)
            .help(action)
        }
    }
}
