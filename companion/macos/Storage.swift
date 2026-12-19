import SwiftUI

struct SpacesConnection: Encodable, Equatable {
    var campaign = ""
    var bucket = ""
    var region = ""
    var accessKeyId = ""
    var secretAccessKey = ""
    var publicUploads = false

    enum Field: Hashable { case campaign, bucket, region, accessKeyId, secretAccessKey }

    var problem: (field: Field, message: String)? {
        func trimmed(_ text: String) -> String { text.trimmingCharacters(in: .whitespacesAndNewlines) }
        if trimmed(campaign).isEmpty { return (.campaign, "Enter your campaign folder name.") }
        if trimmed(bucket).isEmpty { return (.bucket, "Enter your DigitalOcean bucket name.") }
        if trimmed(region).isEmpty { return (.region, "Enter the bucket’s region code, such as nyc3.") }
        if trimmed(accessKeyId).isEmpty { return (.accessKeyId, "Enter the access key ID from DigitalOcean.") }
        if trimmed(secretAccessKey).isEmpty { return (.secretAccessKey, "Enter the secret for this access key.") }
        if trimmed(accessKeyId) == trimmed(secretAccessKey) {
            return (.accessKeyId, "Both key fields match. Copy the access key ID and the secret separately.")
        }
        return nil
    }
}

struct BucketDraft {
    var form = SpacesConnection() {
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
    @FocusState private var focused: SpacesConnection.Field?
    @State private var revealed: SpacesConnection.Field?
    @State private var feedback: BriefFeedback?
    @State private var checking = false
    @State private var saving = false

    var body: some View {
        if info.libraries.isEmpty || adding {
            connection
        } else {
            ForEach(info.libraries, id: \.campaign) { library in
                BucketSummary(cli: model.cli, library: library)
            }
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

    private var connection: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("Connect a DigitalOcean bucket").font(.title3.bold())
            GroupBox {
                Grid(alignment: .leading, horizontalSpacing: 14, verticalSpacing: 12) {
                    GridRow {
                        SettingLabel("Campaign", "Use the exact folder name of the campaign that will use this bucket.")
                        TextField("Campaign name", text: $draft.form.campaign)
                            .focused($focused, equals: .campaign)
                    }
                    GridRow {
                        SettingLabel("Bucket", "Copy just the bucket name from DigitalOcean.")
                        TextField("Bucket name", text: $draft.form.bucket)
                            .focused($focused, equals: .bucket)
                    }
                    GridRow {
                        SettingLabel("Region", "Find the short code after the bucket name in its web address, such as nyc3.")
                        TextField("Enter region code", text: $draft.form.region)
                            .focused($focused, equals: .region)
                    }
                    GridRow {
                        SettingLabel("Access key ID", "Use the limited key for this bucket. Never paste keys into a chat.")
                        keyField("Access key ID", text: $draft.form.accessKeyId, field: .accessKeyId)
                    }
                    GridRow {
                        SettingLabel("Secret key", "DigitalOcean shows this once. Concordium saves both parts in your private settings file on this computer.")
                        keyField("Secret key", text: $draft.form.secretAccessKey, field: .secretAccessKey)
                    }
                }.textFieldStyle(.roundedBorder).padding(10)
            }
            HStack {
                SettingLabel("Let anyone with a link open new uploads", "This applies to new uploads from Concordium, including files used only in GM notes. Existing files keep their permissions.")
                Spacer()
                Toggle("Public links for new uploads", isOn: $draft.form.publicUploads).labelsHidden().toggleStyle(.switch)
            }
            if draft.form.publicUploads {
                FeedbackLabel(.warning, "Public links also work outside Foundry, even for images in GM notes.")
            }
            if !draft.validation.isEmpty {
                FeedbackLabel(.error, draft.validation)
            }
            if model.running {
                FeedbackLabel(.warning, "Stop the server to save.")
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
                Button("Test Bucket") { submit(save: false) }
                Button(saving ? "Saving…" : "Save") { submit(save: true) }
                    .buttonStyle(.borderedProminent)
                    .disabled(!model.editable || !draft.tested)
            }
        }.disabled(model.busy || checking || saving)
        .onReceive(NotificationCenter.default.publisher(for: NSApplication.willResignActiveNotification)) { _ in
            revealed = nil
        }
        .onDisappear { revealed = nil }
    }

    private func submit(save: Bool) {
        guard !checking, !saving, !model.busy, !save || (draft.tested && model.editable) else { return }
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
                await model.update(["storage", "connect-spaces"], success: "Bucket saved.", input: input)
                if !model.message.isEmpty {
                    draft = BucketDraft()
                    adding = false
                } else if model.status != nil && !model.failure.isEmpty {
                    draft.validation = model.failure
                    model.failure = ""
                }
            } else {
                do {
                    _ = try await model.cli.run(["storage", "test-spaces"], input: input)
                    draft.tested = true
                    feedback = .testPassed
                } catch {
                    draft.validation = Notice.failure(error, action: "storage")
                }
            }
        }
    }

    private func keyField(_ title: String, text: Binding<String>, field: SpacesConnection.Field) -> some View {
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
