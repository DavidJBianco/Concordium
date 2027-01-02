import SwiftUI
import ArtificiumUI

struct ForgeHeader: View {
    let bundle: Bundle
    var compact = false

    var body: some View {
        let icon = Image(nsImage: bundle.image(forResource: "Forge.svg") ?? NSApp.applicationIconImage)
        if compact {
            CompanionHeader(title: "Concordium", icon: icon, style: .compact)
        } else {
            HStack(spacing: 12) {
                CompanionHeader(title: "Concordium", subtitle: "Prepare and run your Foundry games.", icon: icon)
                Spacer(minLength: 0)
                Image(systemName: "sparkle").foregroundStyle(.yellow).accessibilityHidden(true)
            }
            .foregroundStyle(Color(red: 1, green: 0.93, blue: 0.73))
            .padding(.horizontal, 24).padding(.vertical, 16)
            .background(LinearGradient(colors: [Color(red: 0.08, green: 0.08, blue: 0.19),
                Color(red: 0.01, green: 0.37, blue: 0.38)], startPoint: .leading, endPoint: .trailing))
        }
    }
}

// Configuration is a disk snapshot. Only the server can describe live activity.
// An HTTP exchange has no durable client identity, even during a long response.
struct ActivitySummary: Equatable {
    let sessions: String
    let detail: String?

    init(_ status: Status?) {
        guard let status, status.running, let counts = status.activity, let streams = counts["stdio"] else {
            sessions = status?.running == false ? "Server stopped" : "Unavailable"
            detail = nil
            return
        }
        sessions = streams == 1 ? "1 stdio session" : "\(streams) stdio sessions"
        var facts = [String]()
        if status.http == true, let http = counts["http"] {
            facts.append(http == 1 ? "1 open HTTP request" : "\(http) open HTTP requests")
        }
        if let work = counts["operations"], work > 0 {
            facts.append(work == 1 ? "1 operation in progress" : "\(work) operations in progress")
        }
        detail = facts.isEmpty ? nil : facts.joined(separator: " · ")
    }
}

struct Overview: View {
    @ObservedObject var model: Model
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        let activity = ActivitySummary(model.status)
        VStack(spacing: 12) {
            CompanionStatusRow(title: "Server", value: model.serverStatus.value,
                               tone: model.serverStatus.tone)
            Divider()
            CompanionStatusRow(title: "Foundry", value: model.foundryStatus.value,
                               tone: model.foundryStatus.tone, detail: model.connectedWorld)
            Divider()
            CompanionStatusRow(title: "AI Clients", value: activity.sessions,
                               tone: .neutral, detail: activity.detail)
        }
        .padding(16)
        .background(.primary.opacity(scheme == .dark ? 0.07 : 0.045), in: RoundedRectangle(cornerRadius: 12))
        if model.failure.isEmpty && model.status?.bridge?.issue == nil {
            nextStep
        }
    }

    @ViewBuilder private var nextStep: some View {
        if model.changed {
            Text("Save or cancel your changes before starting the server.")
            Button("Review Settings") { model.section = .general }
        } else if model.status?.running == false && !model.holding {
            Text("Start the server to use local campaign files and connect your GM tab.")
        } else if model.connectedWorld != nil {
            Text("Check the world and game system before making changes. All connected clients act through the same GM tab.")
            Button("Manage Paired Worlds") { model.section = .worlds }
        } else if model.waitingForFoundry {
            if model.showWelcome {
                Text("Get started").font(.title3.bold())
                Text("Choose a trusted AI client. It can change local campaign files even while Foundry is offline. To play, enable Concordium and open your world as GM.")
                HStack {
                    Button("Review AI Clients") { model.section = .apps }.buttonStyle(.borderedProminent).tint(forgeAccent)
                    Button("View Pairing Guide") { model.openGuide() }
                    Spacer()
                    Button("Dismiss") { model.dismissedWelcome = true }
                }
            } else {
                Text("Open a world as GM").font(.title3.bold())
                Text("Enable Concordium and keep the game tab open. Local campaign tools remain available while Foundry is offline.")
                Button("View Pairing Guide") { model.openGuide() }.buttonStyle(.borderedProminent).tint(forgeAccent)
            }
        }
    }
}

private extension ConnectionStatus {
    var tone: StatusTone {
        switch kind {
        case .success: .ready
        case .warning: .warning
        case .error: .error
        case nil: self == .checking || self == .starting ? .working : .neutral
        }
    }
}
