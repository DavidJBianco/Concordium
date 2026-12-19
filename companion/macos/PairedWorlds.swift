import SwiftUI

struct PairedWorlds: View {
    @ObservedObject var model: Model
    @State private var code = ""
    @State private var forgetting: Status.Device?

    var body: some View {
        let bridge = model.status?.bridge
        VStack(alignment: .leading, spacing: 14) {
            if !model.running {
                FeedbackLabel(.warning, "Start the server in Help & Troubleshooting to manage paired worlds.")
            } else if let request = bridge?.pending {
                GroupBox {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Pair this browser?").font(.headline)
                        details(request)
                        Text("Only enter a code you requested in Foundry. Your AI apps will be able to act as this GM.")
                        HStack {
                            SecureField("Six-digit code", text: $code)
                                .textFieldStyle(.roundedBorder)
                                .onSubmit { pair(request) }
                            Button("Pair") { pair(request) }
                                .buttonStyle(.borderedProminent)
                                .disabled(!valid)
                            Button("Decline") { send("forget", request) }
                        }
                    }.padding(10)
                }
            } else {
                Text("To pair, open your world as a GM and click the Concordium anvil. For a new code, choose Pair this browser in Concordium’s Foundry settings.")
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
        .onChange(of: bridge?.pending?.id) { _, _ in code = "" }
        .onDisappear { code = "" }
        .alert("Forget this browser?", isPresented: Binding(get: { forgetting != nil },
            set: { if !$0 { forgetting = nil } }), presenting: forgetting) { device in
            Button("Forget", role: .destructive) { send("forget", device) }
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
    private var valid: Bool { code.count == 6 && code.allSatisfy { "0123456789".contains($0) } }
    private func pair(_ device: Status.Device) {
        guard valid, !model.busy else { return }
        send("pair", device)
    }
    private func send(_ action: String, _ device: Status.Device) {
        var input = ["id": device.id]
        if action == "pair" { input["code"] = code }
        code = ""
        guard let data = try? JSONEncoder().encode(input) else { return }
        Task { await model.update([action], input: data) }
    }
}
