import SwiftUI

enum MenuCommand: String {
    case pairing = "Review Pairing…", connection = "Open Connection Help", issue = "Review Server Status…"
    case show = "Show Concordium", settings = "Settings…", clients = "AI Clients…", quick = "Quick Actions"
    case help = "Help", about = "About Concordium", quit = "Quit Concordium"
    case back = "Back to Concordium menu", worlds = "Paired Worlds", storage = "Storage", start = "Start Server", stop = "Stop Server…"

    var symbol: String {
        switch self {
        case .pairing, .worlds: "link"
        case .connection, .issue: "exclamationmark.circle"
        case .show: "macwindow"
        case .settings: "gearshape"
        case .clients: "bubble.left.and.bubble.right"
        case .quick: "bolt"
        case .help: "questionmark.circle"
        case .about: "info.circle"
        case .quit: "power"
        case .back: "chevron.left"
        case .storage: "externaldrive.badge.icloud"
        case .start: "play.circle"
        case .stop: "stop.circle"
        }
    }
}

extension Model {
    var menuAttention: MenuCommand? {
        if foundryStatus == .requested { return .pairing }
        if foundryStatus == .failed { return .connection }
        if !failure.isEmpty || serverStatus == .unavailable { return .issue }
        return nil
    }

    func menuEnabled(_ command: MenuCommand) -> Bool {
        switch command {
        case .start: canStart
        case .stop: running && !busy && status?.bridge?.pending == nil
        case .pairing, .connection, .issue: menuAttention == command
        default: true
        }
    }
}

@MainActor final class MenuNavigation: ObservableObject {
    @Published var quick = false
    @Published var selection: MenuCommand?

    func commands(_ model: Model) -> [MenuCommand] {
        if quick { return [.back, .worlds, .storage, model.running ? .stop : .start] }
        return [model.menuAttention].compactMap { $0 } + [.show, .settings, .clients, .quick, .help, .about, .quit]
    }

    func move(_ direction: Int, model: Model) {
        let choices = commands(model).filter { model.menuEnabled($0) }
        let index = selection.flatMap { choices.firstIndex(of: $0) } ?? (direction > 0 ? -1 : 0)
        selection = choices[(index + direction + choices.count) % choices.count]
    }
}

struct StatusMenu: View {
    @ObservedObject var model: Model
    let icon: NSImage
    @ObservedObject var navigation: MenuNavigation
    let perform: (MenuCommand) -> Void
    @Environment(\.colorScheme) private var scheme
    @AccessibilityFocusState private var focus: MenuCommand?

    private var dark: Bool { scheme == .dark }
    private var accent: Color {
        dark ? Color(red: 0.39, green: 0.86, blue: 0.81) : Color(red: 0, green: 0.38, blue: 0.40)
    }
    private var secondary: Color { Color(white: dark ? 0.8 : 0.35) }
    private var warning: Color { dark ? .orange : Color(red: 0.66, green: 0.33, blue: 0) }

    var body: some View {
        VStack(spacing: 0) {
            if !navigation.quick {
                header
                let foundry = model.foundryStatus
                let warn = foundry.kind == .warning || foundry.kind == .error
                status(warn ? "exclamationmark.circle" : foundry == .connected ? "checkmark.circle" : "circle",
                       "Foundry", foundry.value, warn: warn)
                status("desktopcomputer", "Client activity", ActivitySummary(model.status).sessions)
            }
            ForEach(navigation.commands(model), id: \.self) { item in
                if item == .show || item == .about || item == .worlds { divider }
                command(item)
            }
        }
        .font(.system(size: 13))
        .padding(8).frame(width: 284).fixedSize()
        .background(Color(white: dark ? 0.15 : 0.994), in: RoundedRectangle(cornerRadius: 16))
        .overlay(RoundedRectangle(cornerRadius: 16).strokeBorder(Color.primary.opacity(0.14), lineWidth: 0.8)
            .allowsHitTesting(false))
        .onChange(of: navigation.selection) { focus = navigation.selection }
        .onChange(of: navigation.commands(model)) {
            if let selected = navigation.selection, !navigation.commands(model).contains(selected) {
                navigation.selection = nil
            }
        }
    }

    private var header: some View {
        let server = model.serverStatus
        return HStack(spacing: 8) {
            Image(nsImage: icon).resizable().frame(width: 39, height: 39)
                .frame(width: 46, height: 46).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 3) {
                Text("Concordium").font(.system(size: 20, weight: .bold, design: .serif)).foregroundStyle(accent)
                HStack(spacing: 4) {
                    Image(systemName: model.running ? "checkmark.circle.fill" :
                            server == .unavailable ? "exclamationmark.circle.fill" : "circle")
                        .foregroundStyle(model.running ? (dark ? Color.mint : Color(red: 0.03, green: 0.43, blue: 0.29)) : warning)
                        .accessibilityHidden(true)
                    Text(server.message)
                }.font(.system(size: 12, weight: .medium))
            }
            Spacer()
        }
        .accessibilityElement(children: .combine)
        .padding(.horizontal, 7).padding(.vertical, 9)
        .background(accent.opacity(dark ? 0.12 : 0.075), in: RoundedRectangle(cornerRadius: 11))
        .padding(.bottom, 6)
    }

    private var divider: some View { Divider().padding(.horizontal, 8).padding(.vertical, 5) }

    private func symbol(_ name: String) -> some View {
        Image(systemName: name).font(.system(size: 13, weight: .medium)).frame(width: 19).accessibilityHidden(true)
    }

    private func status(_ icon: String, _ label: String, _ value: String, warn: Bool = false) -> some View {
        HStack(spacing: 9) {
            symbol(icon).foregroundStyle(warn ? warning : accent)
            Text(label).fontWeight(.medium).fixedSize()
            Spacer(minLength: 0)
            Text(value).foregroundStyle(warn ? Color.primary : secondary)
                .multilineTextAlignment(.trailing).fixedSize(horizontal: false, vertical: true)
        }
        .padding(.horizontal, 10).frame(minHeight: 25)
        .accessibilityElement(children: .ignore).accessibilityLabel(label).accessibilityValue(value)
    }

    private func command(_ item: MenuCommand) -> some View {
        let urgent = item == model.menuAttention
        let highlight = navigation.selection == item
        let enabled = model.menuEnabled(item)
        return Button {
            perform(item)
        } label: {
            HStack(spacing: 9) {
                symbol(item.symbol).foregroundStyle(urgent ? Color.white : accent)
                Text(item == .back ? "Quick Actions" : item.rawValue)
                    .fontWeight(urgent || item == .back ? .semibold : .regular)
                Spacer()
                if item == .quick {
                    Image(systemName: "chevron.right").font(.system(size: 11, weight: .semibold))
                        .foregroundStyle(.secondary)
                } else if item == .settings || item == .quit {
                    Text(item == .quit ? "⌘Q" : "⌘,").foregroundStyle(secondary)
                }
            }
            .foregroundStyle(urgent ? Color.white : Color.primary)
            .padding(.horizontal, 10).frame(height: 29).contentShape(Rectangle())
            .background(urgent ? forgeAccent : highlight ? accent.opacity(0.15) : .clear,
                        in: RoundedRectangle(cornerRadius: 7))
            .overlay(RoundedRectangle(cornerRadius: 7).stroke(urgent && highlight ? accent : .clear, lineWidth: 2))
        }
        .buttonStyle(.plain).disabled(!enabled)
        .accessibilityFocused($focus, equals: item)
        .onHover { inside in
            if inside && enabled { navigation.selection = item }
            else if navigation.selection == item { navigation.selection = nil }
        }
        .accessibilityLabel(item.rawValue)
        .accessibilityHint(item == .quick ? "Show server, world and storage commands" : "")
    }
}
