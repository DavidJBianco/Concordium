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
    var revision: String?
    var confirmedEndpoint: String?
    var newOnly: Bool?

    static func saved(_ item: Settings.Library) -> Self {
        Self(campaign: item.campaign, bucket: item.bucket, region: item.signingRegion,
             publicUploads: item.publicUploads, endpoint: item.endpoint, prefix: item.prefix,
             publicBaseUrl: item.publicBaseUrl, forcePathStyle: item.forcePathStyle, revision: item.revision)
    }

    static func usesPolicy(_ endpoint: String?) -> Bool {
        guard let endpoint, !endpoint.isEmpty else { return true }
        let host = URL(string: endpoint)?.host?.lowercased() ?? ""
        return host.hasSuffix(".amazonaws.com") || host.hasSuffix(".amazonaws.com.cn")
    }

    var service: String {
        guard let endpoint else { return "https://s3.\(region).amazonaws.com" }
        guard var url = URLComponents(string: endpoint) else { return endpoint }
        url.host = url.host?.lowercased()
        if url.port == 443 && url.scheme == "https" { url.port = nil }
        if url.path == "/" { url.path = "" }
        return url.string ?? endpoint
    }

    var deliveryRoot: String {
        if let url = publicBaseUrl { return url.hasSuffix("/") ? String(url.dropLast()) : url }
        if forcePathStyle == true { return service + "/" + bucket }
        return service.replacingOccurrences(of: "://", with: "://\(bucket).")
    }

    var uploadMode: String { publicUploads ? "Allow anyone with a link" : "Use the bucket’s defaults" }

    func differences(from local: Self) -> [(String, String, String)] {
        func folder(_ path: String?) -> String {
            guard let path, !path.isEmpty else { return "Whole bucket" }
            return path.hasSuffix("/") ? String(path.dropLast()) : path
        }
        return [
            ("Bucket", bucket, local.bucket),
            ("Signing region", region, local.region),
            ("Service address", service, local.service),
            ("Folder", folder(prefix), folder(local.prefix)),
            ("Public address", deliveryRoot, local.deliveryRoot),
            ("Bucket in path", forcePathStyle == true ? "Yes" : "No", local.forcePathStyle == true ? "Yes" : "No"),
            ("New uploads", uploadMode, local.uploadMode)
        ].filter { $0.1 != $0.2 }
    }

    func matches(_ world: Status.Library) -> Bool {
        guard world.provider == "s3" else { return true }
        let other = Self(bucket: world.bucket ?? "", region: world.region ?? "",
                         publicUploads: world.objectPublicRead ?? false, endpoint: world.endpoint,
                         prefix: world.prefix, publicBaseUrl: world.publicBaseUrl, forcePathStyle: world.forcePathStyle)
        return differences(from: other).isEmpty
    }

    func needsConfirmation(_ saved: Settings.Library?) -> Bool {
        guard let saved, revision != nil, accessKeyId.isEmpty || secretAccessKey.isEmpty else { return false }
        return service != Self.saved(saved).service
    }

    enum Field: Hashable { case campaign, bucket, region, accessKeyId, secretAccessKey }

    var problem: (field: Field, message: String)? {
        func trimmed(_ text: String) -> String { text.trimmingCharacters(in: .whitespacesAndNewlines) }
        if trimmed(campaign).isEmpty { return (.campaign, "Choose a campaign.") }
        if trimmed(bucket).isEmpty { return (.bucket, "Enter your bucket name.") }
        if trimmed(region).isEmpty { return (.region, "Enter the bucket’s signing region.") }
        if trimmed(accessKeyId).isEmpty && (revision == nil || !accessKeyId.isEmpty) {
            return (.accessKeyId, "Enter the access key ID from your storage provider.")
        }
        if trimmed(secretAccessKey).isEmpty && (revision == nil || !secretAccessKey.isEmpty) {
            return (.secretAccessKey, "Enter the secret for this access key.")
        }
        if !accessKeyId.isEmpty && trimmed(accessKeyId) == trimmed(secretAccessKey) {
            return (.accessKeyId, "Both key fields match. Copy the access key ID and the secret separately.")
        }
        return nil
    }
}

struct BucketDraft {
    // Pin the displayed destination. A reconnect must never retarget typed keys.
    var device: String?
    var manual = false
    static func shared(_ bridge: Status.Bridge) -> BucketDraft? {
        guard bridge.connected, let id = bridge.id, let library = bridge.library,
              library.provider == "s3", let bucket = library.bucket, let region = library.region else { return nil }
        let form = BucketConnection(campaign: bridge.campaign ?? "", bucket: bucket, region: region,
            publicUploads: library.objectPublicRead ?? false, endpoint: library.endpoint, prefix: library.prefix,
            publicBaseUrl: library.publicBaseUrl, forcePathStyle: library.forcePathStyle)
        return BucketDraft(device: id, form: form)
    }

    func current(_ bridge: Status.Bridge?) -> Bool {
        guard let device else { return manual || form.revision != nil || bridge?.library?.provider != "s3" }
        guard let bridge, bridge.connected, bridge.id == device,
              let library = bridge.library, library.provider == "s3" else { return false }
        return form.matches(library)
    }

    var form = BucketConnection() {
        didSet {
            if form != oldValue {
                tested = false
                delivery = nil
                validation = ""
            }
        }
    }
    var validation = ""
    var tested = false
    var delivery: BucketTest?
}

struct BucketTest: Decodable {
    let delivery: String
    let sampleFile: String?

    var message: String {
        let path = sampleFile ?? "the sample file"
        switch delivery {
        case "readable": return "Anyone with the link can open \(path)."
        case "denied": return "Public access was denied for \(path). Players may not be able to open it. Changing new uploads won’t fix existing files."
        case "not tested": return "No sample file found. Test again after uploading an asset."
        default: return "Couldn’t verify public access to \(path). Check the delivery address."
        }
    }

    var label: some View {
        VStack(alignment: .leading, spacing: 6) {
            FeedbackLabel(.success, "Your key can list files in this bucket.")
            FeedbackLabel(.success, "Visitors can’t list files without a key.")
            FeedbackLabel(delivery == "readable" ? .success : .warning, message).textSelection(.enabled)
        }
    }
}

struct BucketSummary<Comparison: View>: View {
    let cli: CLI
    let library: Settings.Library
    var state: String?
    let edit: () -> Void
    let remove: () -> Void
    @ViewBuilder let comparison: () -> Comparison
    @State private var testing = false
    @State private var showingRepair = false
    @State private var repair: FileAccessRepair?
    @State private var result: BucketTest?
    @State private var errorMessage = ""
    @State private var authenticated = false

    var body: some View {
        GroupBox {
            VStack(alignment: .leading, spacing: 12) {
                Text(verbatim: library.campaign).font(.title3.bold()).textSelection(.enabled)
                Grid(alignment: .leading, horizontalSpacing: 22, verticalSpacing: 6) {
                    row("Provider", library.providerName)
                    row("Bucket", library.bucket)
                    row("Region", library.region)
                    if !library.prefix.isEmpty { row("Folder", library.prefix) }
                    row("New uploads", BucketConnection.saved(library).uploadMode)
                    row("Credentials", result != nil || (state == "ready" && errorMessage.isEmpty) ? "Saved and verified" : "Saved")
                }
                comparison()
                Divider()
                Text("Connection test").font(.headline)
                if let result { result.label }
                else if !errorMessage.isEmpty {
                    if authenticated { FeedbackLabel(.success, "Your key can list files in this bucket.") }
                    FeedbackLabel(.error, errorMessage)
                }
                else if state == "ready" {
                    FeedbackLabel(.success, "Connected. Only authorized users can list files.")
                    Text("Test the bucket to check a file link.").foregroundStyle(.secondary)
                } else if state == "checking" { Text("Checking bucket access…") }
                else if state == "failed" { FeedbackLabel(.warning, "Couldn’t connect. Test the bucket to check your key and listing permissions.") }
                HStack {
                    Button(result == nil && errorMessage.isEmpty ? "Test Bucket" : "Test Again", action: test)
                    if testing { ProgressView().controlSize(.small) }
                    Button("Fix Existing Files…") { showingRepair = true }
                }
                Divider()
                HStack {
                    Button("Edit…", action: edit)
                    Spacer()
                    Button("Remove Configuration…", role: .destructive, action: remove)
                }
            }.padding(10).disabled(testing)
        }
        .sheet(isPresented: $showingRepair, onDismiss: { repair = nil }) {
            if let repair {
                RepairProgress(cli: cli, job: repair)
            } else {
                RepairConfirmation(bucket: library.bucket, folder: library.prefix) { scope in
                    result = nil
                    errorMessage = ""
                    repair = FileAccessRepair(library, scope: scope)
                }
            }
        }
    }

    private func test() {
        testing = true
        authenticated = false
        result = nil
        errorMessage = ""
        Task {
            defer { testing = false }
            do {
                let data = try await cli.run(["storage", "test", library.campaign])
                result = try JSONDecoder().decode(BucketTest.self, from: data)
            } catch {
                let reason = (error as? CLIError)?.message.lowercased() ?? ""
                authenticated = reason.contains("public listing") || reason.contains("verify restricted")
                errorMessage = Notice.failure(error, action: "storage")
            }
        }
    }

    private func row(_ title: String, _ value: String) -> some View {
        GridRow {
            Text(title).foregroundStyle(.secondary)
            Text(verbatim: value).textSelection(.enabled)
        }
    }
}

extension BucketDraft {
    // Never guess from a similar campaign name or an unrelated sole connection.
    func currentLibrary(_ saved: [Settings.Library], hint: String?) -> Settings.Library? {
        if let exact = saved.first(where: { $0.campaign == form.campaign }) { return exact }
        if let hint { return saved.first { $0.campaign == hint } }
        let candidates = saved.filter { $0.bucket == form.bucket && $0.prefix == (form.prefix ?? "") &&
            BucketConnection.saved($0).service == form.service }
        return candidates.count == 1 ? candidates[0] : nil
    }
}

struct UploadMatch: Encodable {
    let device, campaign, revision: String
    let publicUploads: Bool
}

struct StorageView: View {
    @ObservedObject var model: Model
    let info: Settings
    @State private var adding = false
    @State private var draft = BucketDraft()
    @FocusState private var focused: BucketConnection.Field?
    @State private var revealed: BucketConnection.Field?
    @State private var checking = false
    @State private var saving = false
    @State private var restart = false
    @State private var confirmEndpoint = false
    @State private var removal: Settings.Library?
    @State private var folders: [String] = []
    @State private var folderError = ""
    @State private var creating = false
    @State private var newName = ""
    @State private var overrideAccess = false

    private var sharedDraft: BucketDraft? { model.status?.bridge.flatMap(BucketDraft.shared) }
    private var selected: Settings.Library? { info.libraries.first { $0.campaign == draft.form.campaign } }
    private var editing: Bool { draft.form.revision != nil }
    private var busy: Bool { model.busy || checking || saving }
    private var choices: [String] {
        Set(folders + info.libraries.map(\.campaign)).sorted { $0.localizedStandardCompare($1) == .orderedAscending }
    }

    private func load(_ next: BucketDraft) {
        revealed = nil
        overrideAccess = false
        draft = next
        if !folders.isEmpty { suggestCampaign() }
        adding = true
        model.failure = ""
        model.message = ""
    }

    private func suggestCampaign() {
        guard !editing, draft.form.campaign.isEmpty else { return }
        if draft.manual { return }
        if let hint = model.status?.bridge?.campaignHint {
            if choices.contains(hint) { draft.form.campaign = hint }
        } else if choices.count == 1 { draft.form.campaign = choices[0] }
    }

    private func cancel() {
        revealed = nil
        draft = BucketDraft()
        adding = false
        model.failure = ""
    }

    private func optional(_ path: WritableKeyPath<BucketConnection, String?>) -> Binding<String> {
        Binding(get: { draft.form[keyPath: path] ?? "" }, set: { value in
            draft.form[keyPath: path] = value.isEmpty ? nil : value
            if path == \.endpoint && !editing && !overrideAccess {
                draft.form.publicUploads = !BucketConnection.usesPolicy(draft.form.endpoint)
            }
        })
    }

    private func refreshFolders(create: String? = nil) async {
        do {
            let data = try await model.cli.run(["storage", "campaigns"] + (create.map { [$0] } ?? []))
            folders = try JSONDecoder().decode([String].self, from: data)
            folderError = ""
            guard !Task.isCancelled, !editing && !busy else { return }
            if let create { draft.form.campaign = create }
            else if !draft.form.campaign.isEmpty && !choices.contains(draft.form.campaign) {
                draft.form.campaign = ""
                folderError = "This campaign folder is no longer available. Select another campaign."
            } else { suggestCampaign() }
        } catch { folderError = Notice.failure(error, action: "storage") }
    }

    private var chooser: some View {
        GridRow {
            Text("Campaign")
            HStack {
                Picker("Campaign", selection: $draft.form.campaign) {
                    Text("Select a campaign…").tag("")
                    ForEach(choices, id: \.self) { name in
                        let configured = info.libraries.contains { $0.campaign == name }
                        Text(verbatim: name + (configured ? " (configured)" : "")).tag(name)
                    }
                }.labelsHidden()
                Button("New Campaign…") { newName = ""; creating = true }
            }
        }
        .task(id: info.campaignRoot) {
            // Watch the root only. No campaign files are opened.
            let root = URL(fileURLWithPath: info.campaignRoot)
            func modified() -> Date? {
                try? root.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate
            }
            var last = modified()
            await refreshFolders()
            while !Task.isCancelled {
                do { try await Task.sleep(for: .seconds(2)) } catch { return }
                guard !busy, !creating else { continue }
                let date = modified()
                if date != last {
                    last = date
                    await refreshFolders()
                }
            }
        }
        .alert("Create a campaign folder", isPresented: $creating) {
            TextField("Campaign name", text: $newName)
            Button("Create") {
                let name = newName.trimmingCharacters(in: .whitespacesAndNewlines)
                Task { await refreshFolders(create: name) }
            }.disabled(newName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            Button("Cancel", role: .cancel) {}
        } message: { Text("A new folder will be created in \(info.campaignRoot).") }
    }

    private var current: Settings.Library? {
        sharedDraft?.currentLibrary(info.libraries, hint: model.status?.bridge?.campaignHint)
    }

    private func summary(_ library: Settings.Library, shared: BucketDraft? = nil) -> some View {
        BucketSummary(cli: model.cli, library: library, state: shared == nil ? nil : model.status?.bridge?.storageState,
                      edit: { load(BucketDraft(form: .saved(library))) }, remove: { removal = library }) {
            if let shared { comparison(shared, library) }
        }.id(library.revision)
    }

    @ViewBuilder private var overview: some View {
        let others = info.libraries.filter { $0.campaign != current?.campaign }
        if let shared = sharedDraft {
            Text("Current campaign").font(.headline).foregroundStyle(.secondary)
            if let current {
                summary(current, shared: shared)
            } else {
                Text("Choose the campaign that uses this Foundry bucket.")
                Text(verbatim: shared.form.bucket + (shared.form.prefix.flatMap { $0.isEmpty ? nil : "/" + $0 } ?? ""))
                    .font(.headline).textSelection(.enabled)
                Button("Choose Campaign…") { load(shared) }.buttonStyle(.borderedProminent).tint(forgeAccent)
            }
        } else if model.status?.bridge?.library?.provider == "filepicker" {
            Text("This world uses Foundry files.").font(.headline)
        }
        if !others.isEmpty {
            if model.status?.bridge?.connected == true {
                DisclosureGroup("Other saved campaigns (\(others.count))") {
                    ForEach(others, id: \.revision) { summary($0).padding(.top, 10) }
                }
            } else {
                Text("Saved campaigns").font(.headline)
                ForEach(others, id: \.revision) { summary($0) }
            }
        }
        if sharedDraft == nil || current != nil {
            Button("Add Campaign Storage…") { load(BucketDraft(manual: true)) }
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            if info.libraries.isEmpty || adding {
                connection
                    .onAppear { if !adding, let shared = sharedDraft { load(shared) } }
                    .onChange(of: sharedDraft?.device) { _, _ in
                        if !adding, draft.form == BucketConnection(campaign: draft.form.campaign), var shared = sharedDraft {
                            if shared.form.campaign.isEmpty { shared.form.campaign = draft.form.campaign }
                            load(shared)
                        }
                    }
            } else { overview }
        }
        .disabled(busy)
        .alert("Remove configuration for \(removal?.campaign ?? "")?",
               isPresented: Binding(get: { removal != nil }, set: { if !$0 { removal = nil } }),
               presenting: removal) { item in
            Button(model.running ? "Remove and Restart" : "Remove Configuration", role: .destructive) {
                let input = try? JSONEncoder().encode(["campaign": item.campaign, "revision": item.revision])
                if let input { write("remove-bucket", input, "Configuration removed.") }
            }
            Button("Cancel", role: .cancel) {}
        } message: { _ in
            Text("The companion will forget this connection and its saved keys. Your bucket, files and Foundry world settings stay in place." +
                 (model.running ? " Restarting disconnects Foundry and your AI apps." : ""))
        }
    }

    @ViewBuilder private func comparison(_ shared: BucketDraft, _ local: Settings.Library) -> some View {
        let changes = shared.form.differences(from: .saved(local))
        if !changes.isEmpty {
            Divider()
            if changes.count == 1 && changes[0].0 == "New uploads" {
                FeedbackLabel(.warning, "New upload settings differ").font(.headline)
                Text(shared.form.publicUploads
                     ? "Foundry requests public links for new uploads. The companion leaves access up to the bucket."
                     : "Foundry leaves access up to the bucket. The companion requests public links for new uploads.")
                    .fixedSize(horizontal: false, vertical: true)
                if !adding {
                    Text("Match these settings to use shared files. Existing files keep their permissions.")
                        .foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
                    Button("Match Foundry Settings") { matchUploads(shared, local) }
                        .buttonStyle(.borderedProminent).tint(forgeAccent)
                }
            } else {
                FeedbackLabel(.warning, "Review the differences before connecting this campaign.").font(.headline)
                Grid(alignment: .leading, horizontalSpacing: 12, verticalSpacing: 6) {
                    GridRow { Text("Setting"); Text("Foundry"); Text("Companion") }.bold()
                    ForEach(changes, id: \.0) { row in
                        GridRow { Text(row.0); Text(verbatim: row.1); Text(verbatim: row.2) }
                    }
                }.textSelection(.enabled)
            }
            if draft.device != nil && editing {
                Text("Saving updates only the companion. Existing files stay in place.").foregroundStyle(.secondary)
            } else if adding || changes.count != 1 || changes[0].0 != "New uploads" {
                Button("Review Foundry Settings…") {
                    var next = shared
                    next.form.campaign = local.campaign
                    next.form.revision = local.revision
                    load(next)
                }
            }
        }
    }

    private func matchUploads(_ shared: BucketDraft, _ local: Settings.Library) {
        guard let device = shared.device, shared.current(model.status?.bridge), !busy else { return }
        let request = UploadMatch(device: device, campaign: local.campaign, revision: local.revision,
                                  publicUploads: shared.form.publicUploads)
        guard let input = try? JSONEncoder().encode(request) else { return }
        Task {
            await model.update(["storage", "match-uploads"], success: "New uploads now match Foundry. Existing files are unchanged.", input: input)
        }
    }

    private func detail(_ name: String, _ value: String) -> some View {
        GridRow {
            Text(name).fontWeight(.medium)
            Text(verbatim: value).textSelection(.enabled)
        }
    }

    private var connection: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text(editing ? "Edit storage configuration" : "Connect an S3-compatible bucket").font(.title3.bold())
            GroupBox {
                Grid(alignment: .leading, horizontalSpacing: 14, verticalSpacing: 12) {
                    if editing { detail("Campaign", draft.form.campaign) }
                    else { chooser }
                    if editing || selected == nil {
                        if draft.device != nil {
                            detail("Bucket", draft.form.bucket)
                            detail("Signing region", draft.form.region)
                            detail("Service address", draft.form.service)
                            detail("Bucket folder", draft.form.prefix.flatMap { $0.isEmpty ? nil : $0 } ?? "Whole bucket")
                            if let address = draft.form.publicBaseUrl { detail("Public address", address) }
                            if draft.form.forcePathStyle == true { detail("Bucket in path", "Yes") }
                            detail("New uploads", draft.form.uploadMode)
                        } else {
                            editableDetails
                        }
                        GridRow {
                            Text("Access key ID")
                            keyField(editing ? "Keep saved ID" : "Access key ID", text: $draft.form.accessKeyId, field: .accessKeyId)
                        }
                        GridRow {
                            Text("Secret key")
                            keyField(editing ? "Keep saved secret" : "Secret key", text: $draft.form.secretAccessKey, field: .secretAccessKey)
                        }
                    }
                }.textFieldStyle(.roundedBorder).padding(10)
            }
            if !editing && !folderError.isEmpty { FeedbackLabel(.error, folderError) }
            if let selected, !editing {
                Text("This campaign already has a configuration.").foregroundStyle(.secondary)
                if !draft.manual, let shared = sharedDraft { comparison(shared, selected) }
                HStack {
                    Button("Edit…") { load(BucketDraft(form: .saved(selected))) }
                    Button("Cancel", action: cancel)
                }
            } else {
                if editing {
                    Text("Leave either key field blank to keep its saved value.").foregroundStyle(.secondary)
                    if let shared = sharedDraft, let selected, current?.campaign == selected.campaign || draft.device != nil {
                        comparison(shared, selected)
                        if draft.device == nil && shared.form.differences(from: .saved(selected)).isEmpty && !shared.form.differences(from: draft.form).isEmpty {
                            FeedbackLabel(.warning, "This connection differs from the world. Shared files require matching settings.")
                        }
                    }
                } else {
                    Text("Use your own limited key for this bucket. Check the service address before testing.").foregroundStyle(.secondary)
                }
                access
                controls
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: NSApplication.willResignActiveNotification)) { _ in
            revealed = nil
        }
        .onDisappear { revealed = nil }
    }

    @ViewBuilder private var editableDetails: some View {
        GridRow {
            Text("Bucket")
            TextField("Bucket name", text: $draft.form.bucket).focused($focused, equals: .bucket)
        }
        GridRow {
            Text("Signing region")
            TextField("Region code", text: $draft.form.region).focused($focused, equals: .region)
        }
        GridRow {
            Text("Service address")
            TextField("Leave blank for Amazon S3", text: optional(\.endpoint))
        }
        GridRow {
            Text("Bucket folder")
            TextField("Whole bucket", text: optional(\.prefix))
        }
        GridRow {
            Text("Public address")
            TextField("Optional address without folder", text: optional(\.publicBaseUrl))
        }
        GridRow {
            Text("Bucket in path")
            Toggle("Bucket in path", isOn: Binding(get: { draft.form.forcePathStyle ?? false },
                                                  set: { draft.form.forcePathStyle = $0 })).labelsHidden()
        }
    }

    @ViewBuilder private var access: some View {
        if draft.device == nil {
            DisclosureGroup("Advanced settings · \(draft.form.uploadMode)") {
                Toggle("Let anyone with a link open new uploads", isOn: Binding(
                    get: { draft.form.publicUploads }, set: { overrideAccess = true; draft.form.publicUploads = $0 }))
            }
        }
        Text("Anyone with a public link can open it, even for art in GM notes. Existing files keep their permissions.")
            .foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
        if !draft.form.publicUploads {
            FeedbackLabel(.warning, "Players may be unable to load maps, tokens or audio unless your storage service allows anyone with a link to open them.")
        } else if BucketConnection.usesPolicy(draft.form.endpoint) {
            FeedbackLabel(.warning, "Most Amazon S3 buckets reject this option. Allow public links in your bucket settings instead.")
        }
    }

    private var controls: some View {
        VStack(alignment: .leading, spacing: 12) {
            if !draft.current(model.status?.bridge) && !saving {
                FeedbackLabel(.warning, "The world or bucket changed. Reconnect and choose Review Foundry Settings.")
                if let shared = sharedDraft { Button("Review Foundry Settings…") { load(shared) } }
            }
            if !draft.validation.isEmpty { FeedbackLabel(.error, draft.validation) }
            if let delivery = draft.delivery { delivery.label }
            if model.running { Text("Saving restarts the server.").foregroundStyle(.secondary) }
            HStack {
                if !info.libraries.isEmpty || (draft.device != nil && sharedDraft == nil) {
                    Button("Cancel", action: cancel)
                }
                Spacer()
                if checking { ProgressView().controlSize(.small) }
                Button("Test Bucket") {
                    if draft.form.needsConfirmation(selected) { confirmEndpoint = true }
                    else { submit(save: false) }
                }.disabled(!draft.current(model.status?.bridge))
                Button(saving ? "Saving…" : "Save") {
                    if model.running { restart = true } else { submit(save: true) }
                }
                .buttonStyle(.borderedProminent).tint(forgeAccent)
                .disabled(model.status == nil || !draft.tested || !draft.current(model.status?.bridge))
            }
        }
        .alert("Use saved credentials at a new address?", isPresented: $confirmEndpoint) {
            Button("Use Saved Credentials") { submit(save: false, confirmed: true) }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("Confirm with your provider before signing requests to \(draft.form.service).")
        }
        .alert("Save and restart?", isPresented: $restart) {
            Button("Save and Restart") { submit(save: true) }
            Button("Cancel", role: .cancel) {}
        } message: { Text("This disconnects Foundry and your AI apps. Finish any work in progress first.") }
    }

    private func submit(save: Bool, confirmed: Bool = false) {
        guard !busy, !save || (draft.tested && model.status != nil) else { return }
        revealed = nil
        model.message = ""
        model.failure = ""
        draft.tested = false
        draft.delivery = nil
        if let problem = draft.form.problem {
            draft.validation = problem.message
            focused = problem.field
            return
        }
        guard draft.current(model.status?.bridge) else { return }
        var form = draft.form
        if !editing { form.newOnly = true }
        if form.needsConfirmation(selected) && (confirmed || save) { form.confirmedEndpoint = form.service }
        guard let input = try? JSONEncoder().encode(form) else { return }
        draft.validation = ""
        if save {
            write("connect-bucket", input, "Bucket saved.")
        } else {
            checking = true
            Task {
                defer { checking = false }
                do {
                    let data = try await model.cli.run(["storage", "test-bucket"], input: input)
                    draft.delivery = try JSONDecoder().decode(BucketTest.self, from: data)
                    draft.tested = true
                } catch { draft.validation = Notice.failure(error, action: "storage") }
            }
        }
    }

    private func write(_ command: String, _ input: Data, _ success: String) {
        guard !busy else { return }
        saving = true
        Task {
            defer { saving = false }
            let resume = model.running
            if resume {
                await model.stop()
                guard !model.running && model.failure.isEmpty else { return }
            }
            await model.update(["storage", command], success: success, input: input)
            let failure = model.failure
            if model.message == success { cancel() }
            if resume {
                model.start()
                if !failure.isEmpty { model.failure = failure }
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
