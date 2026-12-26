import SwiftUI

@MainActor final class FileAccessRepair: ObservableObject {
    enum Scope: String, Encodable { case bucket, folder }

    struct Request: Encodable {
        let campaign, bucket, revision: String
        let scope: Scope
        let confirmPublicRead = true
        var cursor: String?
    }

    struct Batch: Decodable {
        struct Entry: Decodable {
            let path, outcome: String
            var reason: String {
                switch outcome {
                case "manual": return "Check custom permissions or delivery settings with your provider."
                case "changed": return "The file or its permissions changed. Skipped."
                case "rejected": return "The provider rejected the change."
                case "unverified": return "Permissions updated, but the public link could not be verified."
                case "unknown": return "Change unconfirmed. Check the provider before retrying."
                case "interrupted": return "The saved connection changed or became unavailable."
                default: return "Couldn’t check this link. No change made."
                }
            }
        }
        let results: [Entry]
        let skipped: Int
        let next: String?
        let stopped: Bool
    }

    let destination: String
    private let request: Request
    private var started = false
    @Published var stopping = false
    @Published private(set) var finished = false
    @Published private(set) var fixed = 0
    @Published private(set) var alreadyPublic = 0
    @Published private(set) var skipped = 0
    @Published private(set) var issues: [Batch.Entry] = []
    @Published private(set) var interruption = ""
    var checked: Int { fixed + alreadyPublic + skipped + issues.count }

    init(_ library: Settings.Library, scope: Scope) {
        destination = library.bucket + (scope == .folder ? "/" + library.prefix : "")
        request = Request(campaign: library.campaign, bucket: library.bucket, revision: library.revision, scope: scope)
    }

    func run(_ cli: CLI) async {
        guard !started else { return }
        started = true
        defer { finished = true }
        var data = request
        var seen = Set<String>()
        do {
            repeat {
                guard !stopping, !Task.isCancelled else {
                    interruption = "Stopped after the current batch. Completed changes remain in place."
                    return
                }
                let response = try await cli.run(["storage", "fix-files"], input: JSONEncoder().encode(data))
                let batch = try JSONDecoder().decode(Batch.self, from: response)
                skipped += batch.skipped
                for entry in batch.results {
                    switch entry.outcome {
                    case "readable": fixed += 1
                    case "alreadyPublic": alreadyPublic += 1
                    default: issues.append(entry)
                    }
                }
                if batch.stopped {
                    interruption = "Stopped before finishing. Check the files below before retrying."
                    return
                }
                if let next = batch.next, !seen.insert(next).inserted {
                    interruption = "The storage provider repeated a page. Stopped to avoid repeating changes."
                    return
                }
                data.cursor = batch.next
            } while data.cursor != nil
        } catch {
            interruption = "Repair incomplete. " + Notice.failure(error, action: "storage") +
                " Verify the last batch before retrying."
        }
    }
}

struct RepairConfirmation: View {
    let bucket: String
    let folder: String
    let confirm: (FileAccessRepair.Scope) -> Void

    var body: some View {
        ConfirmationPanel(title: "Make existing files public?", icon: SectionID.storage.icon) {
            FeedbackLabel(.warning, "Anyone with a link can open these files once they’re public. This includes artwork used only in GM notes.")
            GroupBox {
                VStack(alignment: .leading, spacing: 8) {
                    Grid(alignment: .leading, horizontalSpacing: 18, verticalSpacing: 6) {
                        GridRow {
                            Text("Bucket").foregroundStyle(.secondary)
                            Text(verbatim: bucket).fontWeight(.medium)
                        }
                        if !folder.isEmpty {
                            GridRow {
                                Text("Campaign folder").foregroundStyle(.secondary)
                                Text(verbatim: folder).fontWeight(.medium)
                            }
                        }
                    }.textSelection(.enabled)
                    if !folder.isEmpty {
                        Divider()
                        Text("The entire bucket may include files from other campaigns.")
                    }
                }.padding(10).frame(maxWidth: .infinity, alignment: .leading)
            }
            Text("Pause uploads and edits first. Concordium skips restricted files and files with custom permissions.")
        } actions: {
            if !folder.isEmpty {
                Button("Fix Campaign Folder Only") { confirm(.folder) }
            }
            Button("Fix Entire Bucket", role: .destructive) { confirm(.bucket) }
        }
    }
}

struct RepairProgress: View {
    let cli: CLI
    @ObservedObject var job: FileAccessRepair
    @Environment(\.dismiss) private var dismiss
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text(job.finished ? (job.interruption.isEmpty ? "Repair finished" : "Repair stopped") : "Fixing existing files")
                .font(.title2.bold())
            Text(verbatim: job.destination).textSelection(.enabled)
            if !job.finished {
                HStack {
                    ProgressView().controlSize(.small)
                    Text(job.stopping ? "Finishing the current batch…" : "\(job.checked) files processed")
                }
            }
            Grid(alignment: .leading, horizontalSpacing: 20, verticalSpacing: 6) {
                GridRow { Text("Made public and verified"); Text("\(job.fixed)") }
                GridRow { Text("Already public"); Text("\(job.alreadyPublic)") }
                GridRow { Text("Restricted or unsupported"); Text("\(job.skipped)") }
                GridRow { Text("Needs attention"); Text("\(job.issues.count)") }
            }.monospacedDigit()
            if !job.interruption.isEmpty { FeedbackLabel(.warning, job.interruption) }
            if !job.issues.isEmpty {
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 8) {
                        ForEach(job.issues.indices, id: \.self) { index in
                            let entry = job.issues[index]
                            Text(verbatim: entry.path).textSelection(.enabled)
                            Text(entry.reason).font(.callout).foregroundStyle(.secondary)
                            Divider()
                        }
                    }
                }.frame(height: 150)
            }
            HStack {
                Spacer()
                if job.finished { Button("Done") { dismiss() }.keyboardShortcut(.defaultAction) }
                else { Button("Stop After This Batch") { job.stopping = true }.disabled(job.stopping) }
            }
        }
        .padding(22).frame(width: 510, alignment: .leading)
        .background(Color(nsColor: .windowBackgroundColor))
        .tint(.companionTint(in: scheme))
        .interactiveDismissDisabled(!job.finished)
        .task { await job.run(cli) }
    }
}
