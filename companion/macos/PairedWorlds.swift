import SwiftUI

struct PairedWorlds: View {
    @ObservedObject var model: Model
    @State private var forgetting: Status.Device?

    var body: some View {
        let bridge = model.status?.bridge
        VStack(alignment: .leading, spacing: 14) {
            if !model.running {
                FeedbackLabel(.warning, "Choose Start Server above to manage paired worlds.")
            } else {
                Text("Open your world as GM to pair or reconnect automatically. For a new code, choose Pair this browser in Concordium’s Foundry settings.")
                    .foregroundStyle(.secondary)
            }
            ForEach(bridge?.paired ?? []) { device in
                GroupBox {
                    HStack {
                        VStack(alignment: .leading, spacing: 6) {
                            details(device)
                            if bridge?.id == device.id {
                                FeedbackLabel(.success, "Connected")
                            } else if let seen = device.lastSeen {
                                Text("Last connected " + seen.prefix(10)).foregroundStyle(.secondary)
                            }
                        }
                        Spacer()
                        Button("Forget…") { forgetting = device }
                    }.padding(10)
                }
            }
        }
        .disabled(model.busy)
        .alert("Forget this browser?", isPresented: Binding(get: { forgetting != nil },
            set: { if !$0 { forgetting = nil } }), presenting: forgetting) { device in
            Button("Forget", role: .destructive) {
                Task { await model.respond(to: device) }
            }
            Button("Cancel", role: .cancel) {}
        } message: { device in
            Text("This ends access for " + device.name + " in " + device.world + " on this computer. You’ll need a new code to reconnect.")
        }
    }

    private func details(_ device: Status.Device) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(verbatim: device.world + " · " + device.name).font(.headline)
            Text(verbatim: device.origin).textSelection(.enabled)
            Text(verbatim: "Browser " + device.id.prefix(8)).foregroundStyle(.secondary)
        }
    }
}

struct PairingRequest: View {
    @ObservedObject var model: Model
    let request: Status.Device
    @State private var code = ""
    @FocusState private var focused: Bool
    private var valid: Bool { code.count == 6 && code.allSatisfy { "0123456789".contains($0) } }

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Label("Pair with Foundry?", systemImage: "link").font(.title2.bold())
            Text("Check that these details match the game tab you opened. Your AI apps will be able to act as this GM.")
                .fixedSize(horizontal: false, vertical: true)
            GroupBox {
                Grid(alignment: .leading, horizontalSpacing: 16, verticalSpacing: 8) {
                    row("Site", request.origin)
                    row("World", request.world)
                    row("GM", request.name)
                    row("Browser", String((request.browser ?? request.id).prefix(8)))
                }.frame(maxWidth: .infinity, alignment: .leading).padding(8)
            }
            Text("Enter the six-digit code from Foundry. It expires after five minutes or one attempt.").font(.callout)
            SecureField("Six-digit code from Foundry", text: $code)
                .textFieldStyle(.roundedBorder).focused($focused)
                .onAppear { focused = true }
                .onSubmit { submit() }
            HStack {
                Button("Decline") { Task { await model.respond(to: request) } }.keyboardShortcut(.cancelAction)
                Spacer()
                Button("Pair & Connect", action: submit)
                    .buttonStyle(.borderedProminent).tint(forgeAccent).disabled(!valid)
            }
        }
        .disabled(model.busy)
        .padding(24).frame(width: 440)
    }

    private func row(_ label: String, _ value: String) -> some View {
        GridRow {
            Text(label).foregroundStyle(.secondary)
            Text(verbatim: value).fontWeight(.medium).fixedSize(horizontal: false, vertical: true)
        }
    }

    private func submit() {
        guard valid, !model.busy else { return }
        let entered = code
        code = ""
        Task { await model.respond(to: request, code: entered) }
    }
}

extension Model {
    func respond(to device: Status.Device, code: String? = nil) async {
        var input = ["id": device.id]
        input["code"] = code
        guard let data = try? JSONEncoder().encode(input) else { return }
        await update([code == nil ? "forget" : "pair"], input: data)
    }
}
