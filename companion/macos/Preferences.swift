import AppKit

enum Appearance: String, CaseIterable {
    case system, light, dark

    var label: String {
        switch self {
        case .system: "System Default"
        case .light: "Light"
        case .dark: "Dark"
        }
    }

    var native: NSAppearance? {
        switch self {
        case .system: nil
        case .light: NSAppearance(named: .aqua)
        case .dark: NSAppearance(named: .darkAqua)
        }
    }
}

struct Preferences: Equatable {
    var http = false

    init() {}
    init(_ settings: Settings) {
        http = settings.http
    }
}

enum Notice {
    static let restart = "Concordium has changed. Stop the server and start it again."

    static func connection(_ issue: String?) -> String? {
        switch issue {
        case "module": "Update the Concordium module in Foundry. See Help & Troubleshooting."
        case "companion": "Update this app to connect to Foundry. See Help & Troubleshooting."
        case "environment": "This Foundry module belongs to a different copy of Concordium."
        case "pairing": "In Foundry, choose Pair this browser for a new code."
        case "busy": "Disconnect your other Foundry tab first."
        case .some: "Couldn’t check the Foundry module. Try connecting again."
        case .none: nil
        }
    }

    // Stable companion-server codes in server/cli.ts. Never parse stderr
    // or surface the OS diagnostic, which can contain a private path.
    static func startupFailure(_ code: Int32) -> String {
        switch code {
        case 20: return "Use the Concordium companion to start the server."
        case 21: return "Another copy of Concordium is running. Stop it there first."
        case 22: return "This copy of Concordium has changed. Quit and reopen it."
        case 23: return "Another app is using this connection. Close it and try again."
        case 24: return "Concordium can’t open this folder. Check that you have permission to open it."
        case 25: return "There’s too little disk space. Free up space and try again."
        case 26: return "A file or folder is missing. Check your campaign folder."
        case 27: return "Check the server settings and private profile."
        default: return "Couldn’t start the server. See Help & Troubleshooting."
        }
    }

    // Keep raw tool errors, file names and command arguments out of the window.
    static func failure(_ error: Error, action: String) -> String {
        let reason = error.localizedDescription.lowercased()
        if reason.contains("another checkout") || reason.contains("another concordium") {
            return startupFailure(21)
        }
        if reason.contains("stop the active") { return "Stop the server before changing these settings." }
        if reason.contains("port is in use") { return startupFailure(23) }
        if reason.contains("skills have changed") || reason.contains("server options differ") { return restart }
        if reason.contains("stale registration") || reason.contains("rebuild") {
            return startupFailure(22)
        }
        if reason.contains("switched to the verified copy") {
            return "Campaigns moved. Check the old folder for files left behind."
        }
        if reason.contains("eacces") || reason.contains("eperm") {
            return startupFailure(24)
        }
        if reason.contains("enospc") { return startupFailure(25) }
        if reason.contains("settings changed") { return "Settings changed elsewhere. Reload them and try again." }
        if reason.contains("enoent") { return startupFailure(26) }
        switch action {
        case "pair", "forget": return "Request expired. Check Paired Worlds and try again."
        case "storage":
            if reason.contains("eexist") { return "That campaign folder already exists. Select it from the list." }
            if reason.contains("directory or file name") { return "Choose a campaign name without slashes." }
            if reason.contains("already has storage") { return "This campaign already has storage. Choose a different campaign." }
            if reason.contains("separate buckets") { return "Another campaign already uses this bucket." }
            if reason.contains("public listing") { return "Anyone can list these files. Restrict file listing in your bucket settings." }
            if reason.contains("verify restricted") { return "Couldn’t check who can list the files. Check your connection and try again." }
            if reason.contains("duplicate accesskey") { return "Both key fields match. Copy the ID and secret separately." }
            if reason.contains("unknown accesskey") { return "The storage service didn’t recognize the access key ID. Copy it again." }
            if reason.contains("signature mismatch") { return "Check that the secret belongs to this access key ID." }
            if reason.contains("access denied") { return "Check that the key has access to this bucket." }
            if reason.contains("bucket not found") { return "The storage service couldn’t find that bucket. Check its name and region." }
            if reason.contains("timed out") { return "The storage service didn’t respond. Check your connection and try again." }
            if reason.contains("cannot list") { return "Can’t open this bucket. Check the name, region and both keys." }
            if reason.contains("endpoint") || reason.contains("service address") { return "Check the service address. Use the full address beginning with https://." }
            if reason.contains("campaign") { return "Enter a single campaign folder name." }
            if reason.contains("bucket") { return "Enter the bucket name without the web address." }
            if reason.contains("region") { return "Enter the region code." }
            if reason.contains("accesskey") { return "Copy both parts of the limited key from your storage provider." }
            return "Couldn’t update storage. Check your details and try again."
        case "workspace":
            if reason.contains("containing campaigns") { return "Select the folder that contains Campaigns." }
            if reason.contains("switched to the verified") { return "The verified copy is selected. Check the old folder for remaining files." }
            if reason.contains("eexist") { return "That folder already exists. Choose a new name." }
            if reason.contains("cannot move") { return "Can’t move linked files. Choose a different folder." }
            if reason.contains("verification failed") { return "Couldn’t verify the copy. Your originals are unchanged." }
            return "Can’t use that workspace. Choose a folder separate from the private profile."
        case "companion-server": return startupFailure(28)
        case "stop": return "Couldn’t stop the server. Try again."
        case "status": return "Couldn’t check the server. Trying again…"
        case "configure": return "Couldn’t save your settings. Check them and try again."
        default: return "Couldn’t load settings. Try reloading them."
        }
    }
}
