import SwiftUI

struct ConfirmationPanel<Content: View, Actions: View>: View {
    let title: String
    let icon: String
    @ViewBuilder let content: () -> Content
    @ViewBuilder let actions: () -> Actions
    @Environment(\.dismiss) private var dismiss
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Label {
                Text(title).font(.title2.bold())
            } icon: {
                Image(systemName: icon).font(.title2).foregroundStyle(.tint)
            }
            content()
            Divider()
            HStack(spacing: 10) {
                Button("Cancel", role: .cancel) { dismiss() }.keyboardShortcut(.cancelAction)
                Spacer()
                actions()
            }
            .foregroundStyle(.tint)
        }
        .padding(22)
        .frame(width: 510, alignment: .leading)
        .fixedSize(horizontal: false, vertical: true)
        .background(Color(nsColor: .windowBackgroundColor))
        .tint(.companionTint(in: scheme))
    }
}

enum FeedbackKind: CaseIterable {
    case success, warning, error

    var symbol: String {
        switch self {
        case .success: "checkmark.circle.fill"
        case .warning: "exclamationmark.triangle.fill"
        case .error: "xmark.circle.fill"
        }
    }

    // Darker shades keep small text readable on light backgrounds.
    func color(in scheme: ColorScheme) -> Color {
        switch (self, scheme) {
        case (.success, .dark): Color(red: 0.37, green: 0.88, blue: 0.53)
        case (.warning, .dark): Color(red: 1, green: 0.73, blue: 0.28)
        case (.error, .dark): Color(red: 1, green: 0.50, blue: 0.48)
        case (.success, _): Color(red: 0.02, green: 0.42, blue: 0.20)
        case (.warning, _): Color(red: 0.64, green: 0.30, blue: 0)
        case (.error, _): Color(red: 0.76, green: 0.12, blue: 0.13)
        }
    }
}

struct FeedbackLabel: View {
    let kind: FeedbackKind
    let message: String
    @Environment(\.colorScheme) private var scheme

    init(_ kind: FeedbackKind, _ message: String) {
        self.kind = kind
        self.message = message
    }

    var body: some View {
        Label(message, systemImage: kind.symbol)
            .foregroundStyle(kind.color(in: scheme))
            .fixedSize(horizontal: false, vertical: true)
    }
}

// A fresh ID on repeated clicks restarts the dismissal timer.
struct BriefFeedback: Identifiable {
    let id = UUID()
    let kind: FeedbackKind
    let message: String

    static func copy(_ ok: Bool) -> Self {
        Self(kind: ok ? .success : .error, message: ok ? "Copied" : "Couldn’t copy")
    }
}

struct FeedbackBadge: View {
    @Binding var feedback: BriefFeedback?
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        if let current = feedback {
            FeedbackLabel(current.kind, current.message)
                .font(.callout.weight(.medium))
                .fixedSize()
                .padding(.horizontal, 9)
                .background {
                    Capsule().fill(current.kind.color(in: scheme).opacity(0.09))
                        .padding(.vertical, -3)
                }
                .allowsHitTesting(false)
                .task(id: current.id) {
                    do { try await Task.sleep(for: .seconds(2)) } catch { return }
                    if feedback?.id == current.id { feedback = nil }
                }
        }
    }
}
