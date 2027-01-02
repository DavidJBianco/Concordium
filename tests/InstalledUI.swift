// Optional local walkthrough. Run with a disposable app copied from the DMG.
// The test starts a fresh copy and targets only its own process IDs.
import AppKit
import ApplicationServices

let files = FileManager.default
let env = ProcessInfo.processInfo.environment
if let session = CGSessionCopyCurrentDictionary() as? [String: Any],
   session["CGSSessionScreenIsLocked"] as? Bool == true {
    print("The desktop is locked. Run the walkthrough in an active test session.")
    exit(1)
}
guard AXIsProcessTrusted(), let source = env["CONCORDIUM_TEST_APP"], source.hasSuffix("/Concordium.app") else {
    print("Set CONCORDIUM_TEST_APP to a disposable app and use an Accessibility-enabled terminal.")
    exit(1)
}
// The client editor rejects symlink ancestors. Foundation abbreviates
// /private/var to /var, so use POSIX realpath for the existing parent.
func temporaryHome() throws -> URL {
    guard let path = realpath(files.temporaryDirectory.path, nil) else { throw CocoaError(.fileNoSuchFile) }
    defer { free(path) }
    return URL(fileURLWithPath: String(cString: path)).appendingPathComponent("Concordium-UI-" + UUID().uuidString)
}
let home = try temporaryHome()
let bundle = home.appendingPathComponent("Applications/Concordium.app")
let config = home.appendingPathComponent(".codex/config.toml")
let executable = bundle.appendingPathComponent("Contents/MacOS/Concordium")
var process = Process()
var pid: pid_t { process.processIdentifier }
var app: AXUIElement { AXUIElementCreateApplication(pid) }
func start() throws {
    process = Process()
    process.environment = ["HOME": home.path, "CFFIXED_USER_HOME": home.path, "PATH": "/usr/bin:/bin:/usr/sbin:/sbin"]
    process.currentDirectoryURL = home
    process.executableURL = executable
    try process.run()
    settleUI(1.4)
    AXUIElementSetAttributeValue(app, "AXFrontmost" as CFString, kCFBooleanTrue)
    find("Server, Running")
}
func cleanup() {
    if process.isRunning { process.terminate(); process.waitUntilExit() }
    try? files.removeItem(at: home)
}

func attr(_ e: AXUIElement, _ name: String) -> CFTypeRef? {
    var result: CFTypeRef?
    AXUIElementCopyAttributeValue(e, name as CFString, &result)
    return result
}
func string(_ e: AXUIElement, _ key: String) -> String { attr(e,key) as? String ?? "" }
func tree(_ e: AXUIElement, depth: Int = 0) -> [AXUIElement] {
    if depth > 12 { return [] }
    return [e] + (attr(e, "AXChildren") as? [AXUIElement] ?? []).flatMap { tree($0, depth: depth+1) }
}
func log(_ e: AXUIElement) {
    for element in tree(e) {
        print(string(element, "AXRole"), string(element, "AXTitle"), string(element, "AXDescription"), string(element, "AXValue").prefix(80))
    }
}
func settleUI(_ seconds: Double = 0.35) { Thread.sleep(forTimeInterval: seconds) }
func windows() -> [AXUIElement] { attr(app,"AXWindows") as? [AXUIElement] ?? [] }
func visible() -> [AXUIElement] { windows().flatMap { tree($0) } }
func label(_ e: AXUIElement) -> String {
    ["AXDescription","AXTitle","AXValue"].map { string(e, $0) }.first { !$0.isEmpty } ?? ""
}
func fail(_ message: String) -> Never {
    print("FAILED", message)
    windows().filter { string($0, "AXRole") == "AXWindow" }.forEach { log($0) }
    cleanup()
    exit(1)
}
@discardableResult func find(_ title: String, _ role: String? = nil, menu: Bool = false) -> AXUIElement {
    for _ in 0..<25 {
        if !process.isRunning { fail("Test copy stopped") }
        let list = menu ? tree(attr(app, "AXExtrasMenuBar") as! AXUIElement) : visible()
        if let e = list.first(where: { label($0) == title && (role == nil || string($0, "AXRole") == role) }) { return e }
        settleUI(0.18)
    }
    fail("Missing " + title)
}
func elementSize(_ e: AXUIElement) -> CGSize {
    var size = CGSize.zero
    guard let raw = attr(e, "AXSize"),
          AXValueGetValue(raw as! AXValue, .cgSize, &size), size.height > 0 else {
        fail("Missing accessibility frame")
    }
    return size
}
func press(_ e: AXUIElement) {
    guard AXUIElementPerformAction(e,kAXPressAction as CFString) == .success else { fail("Press " + label(e)) }
    settleUI()
}
func click(_ title: String) { press(find(title, "AXButton")) }
func key(_ code: CGKeyCode, command: Bool = true) {
    for down in [true,false] {
        let ev = CGEvent(keyboardEventSource:nil, virtualKey: code, keyDown: down)!
        ev.flags = command ? .maskCommand : []
        ev.postToPid(pid)
    }
    settleUI()
}
func capture(_ name: String, menu: Bool = false) {
    guard let folder = env["CONCORDIUM_UI_PREVIEWS"] else { return }
    settleUI(0.25)
    let list = CGWindowListCopyWindowInfo([.optionOnScreenOnly,.excludeDesktopElements],0) as! [[String:Any]]
    let owned = list.filter { ($0["kCGWindowOwnerPID"] as? Int32) == pid }
    guard let window = owned.first(where: { w in
        guard let bounds = w["kCGWindowBounds"] as? [String:Any], let h = bounds["Height"] as? Int else {return false}
        if name.hasPrefix("about-") { return (bounds["Width"] as? Int) == 440 && h > 200 }
        return h > 100 && (menu ? (w["kCGWindowLayer"] as? Int ?? 0) > 0 : true)
    }) else { print(owned.map{$0["kCGWindowBounds"]!}); fail("no window " + name) }
    let p = Process()
    p.executableURL = URL(fileURLWithPath:"/usr/sbin/screencapture")
    p.arguments = ["-ox", "-l", String(window["kCGWindowNumber"] as! Int), folder + "/installed-" + name + ".png"]
    try! p.run()
    p.waitUntilExit()
    if p.terminationStatus != 0 { fail("capture " + name) }
    print("Captured", name)
    fflush(stdout)
}
func checkLicense(_ suffix: String) throws {
    let file = bundle.appendingPathComponent("Contents/Resources/LICENSE.txt")
    let raw = try String(contentsOf: file, encoding: .utf8).trimmingCharacters(in: .newlines)
    let paragraphs = raw.components(separatedBy: "\n\n")
    guard paragraphs.count == 5, paragraphs.first == "MIT License",
          raw.hasSuffix("SOFTWARE.") else { fail("Unexpected bundled MIT license") }
    // Keep the notices exact. Only the prose paragraphs lose their hard wraps.
    let expected = (Array(paragraphs.prefix(2)) + paragraphs.dropFirst(2).map {
        $0.replacingOccurrences(of: "\n", with: " ")
    }).joined(separator: "\n\n")
    press(find("View MIT License", "AXLink"))
    find("Concordium License")
    find("Done", "AXButton")
    guard let area = visible().first(where: { element in
        string(element, "AXRole") == "AXScrollArea" && tree(element).contains { label($0) == expected }
    }) else { fail("License text, notices or paragraph wrapping differ from the bundled file") }
    guard let bar = attr(area, "AXVerticalScrollBar") else { fail("Missing license scroll bar") }
    let scroll = bar as! AXUIElement
    func position() -> Double { (attr(scroll, "AXValue") as? NSNumber)?.doubleValue ?? -1 }
    guard position() == 0 else { fail("License did not open at the top") }
    capture("license-top" + suffix)
    guard AXUIElementSetAttributeValue(scroll, "AXValue" as CFString, NSNumber(value: 1.0)) == .success else {
        fail("Could not scroll to the final disclaimer")
    }
    settleUI()
    guard position() >= 0.99 else { fail("Final disclaimer out of reach") }
    capture("license-bottom" + suffix)
    click("Done")
    if visible().contains(where: { label($0) == "Done" }) { fail("Done did not close the license") }
    press(find("View MIT License", "AXLink"))
    find("Done", "AXButton")
    key(53, command: false)
    if visible().contains(where: { label($0) == "Done" }) { fail("Escape did not close the license") }
    print("Verified license notices, three reflowed paragraphs, scroll to end, Done and Escape", suffix)
}

func confirm(_ title: String) {
    find("Cancel", "AXButton")
    guard let action = visible().last(where: { string($0, "AXRole") == "AXButton" && label($0) == title }) else {
        fail("Missing confirmation " + title)
    }
    press(action)
}
func quit() {
    key(12) // Command-Q
    for _ in 0..<50 {
        if !process.isRunning { return }
        settleUI(0.1)
    }
    fail("Quit did not finish")
}

// Compare bytes as well as the visible state. A second pass can start with
// a TOML file left behind after removing the first registration.
func reviewRegistration(_ suffix: String) throws {
    func contents() throws -> Data? {
        files.fileExists(atPath: config.path) ? try Data(contentsOf: config) : nil
    }
    func preview(_ title: String, confirm verb: String, name: String) throws {
        let before = try contents()
        click(title)
        find(verb, "AXButton")
        find("Cancel", "AXButton")
        guard try contents() == before else { fail("Opening \(title) changed the file") }
        capture(name + suffix)
        if verb == "Configure" { key(53, command: false) } else { click("Cancel") }
        find(title, "AXButton")
        guard try contents() == before, !visible().contains(where: { label($0) == "Cancel" }) else {
            fail("Cancelling \(title) changed the file or kept the sheet open")
        }
        print("Verified", title, "→", verb, "and cancellation", suffix)
    }

    try preview("Configure Automatically…", confirm: "Configure", name: "review")
    click("Configure Automatically…")
    confirm("Configure")
    find("Configured")
    find("Review Removal…", "AXButton")
    let registration = try String(contentsOf: config, encoding: .utf8)
    guard registration.contains("mcp_servers.concordium"), registration.contains("--environment") else {
        fail("Incomplete registration")
    }
    AXUIElementSetAttributeValue(app, "AXFrontmost" as CFString, kCFBooleanTrue)
    capture("configured" + suffix)
    try preview("Review Removal…", confirm: "Remove", name: "removal")
    click("Review Removal…")
    confirm("Remove")
    find("Not configured")
    if let data = try contents(), String(decoding: data, as: UTF8.self).contains("mcp_servers.concordium") {
        fail("The removed entry is still on disk")
    }
    let other = "[mcp_servers.concordium]\ncommand = \"fixture\"\n"
    try other.write(to: config, atomically: true, encoding: .utf8)
    click("Check settings again")
    find("Needs updating")
    find("Review Changes…", "AXButton")
    AXUIElementSetAttributeValue(app, "AXFrontmost" as CFString, kCFBooleanTrue)
    capture("different" + suffix)
    try preview("Review Changes…", confirm: "Replace Existing Entry", name: "replacement")
    click("Review Changes…")
    find("Replace Existing Entry")
    let changed = other + "args = [\"changed\"]\n"
    try changed.write(to: config, atomically: true, encoding: .utf8)
    confirm("Replace Existing Entry")
    guard try String(contentsOf: config, encoding: .utf8) == changed else { fail("Overwrote intervening change") }
    capture("stale" + suffix)
    click("Check settings again")
    click("Review Changes…")
    confirm("Replace Existing Entry")
    find("Configured")
    find("Review Removal…", "AXButton")
    guard try String(contentsOf: config, encoding: .utf8).contains("--environment") else {
        fail("Refreshed replacement did not reach disk")
    }
    print("Confirmed add, remove, stale refusal and refreshed replacement", suffix)
}

func walkthrough() throws {
    try files.createDirectory(at: bundle.deletingLastPathComponent(), withIntermediateDirectories: true)
    defer { cleanup() }
    try files.copyItem(at: URL(fileURLWithPath: source), to: bundle)
    try start()
    find("Foundry, Waiting for a world")
    find("AI Clients, 0 stdio sessions")
    capture("welcome")
    click("Dismiss")
    find("Open a world as GM")
    capture("returning")
    key(43) // Command-comma
    find("Settings", "AXHeading")
    for theme in ["Dark", "Light"] {
        let suffix = "-" + theme.lowercased()
        key(19) // Command-2
        find("Settings", "AXHeading")
        click(theme)
        capture("settings" + suffix)
        press(find("Advanced", "AXDisclosureTriangle"))
        let http = find("Allow local HTTP connections", "AXCheckBox")
        guard (attr(http, "AXEnabled") as? Bool) == false else { fail("HTTP editable while running") }
        capture("advanced" + suffix)
        key(18) // Command-1
        find("Overview", "AXHeading")
        find("Open a world as GM")
        capture("overview" + suffix)
        key(21) // Command-4
        find("Paired Worlds", "AXHeading")
        capture("worlds" + suffix)
        key(23) // Command-5
        find("Storage", "AXHeading")
        capture("storage" + suffix)
        key(22) // Command-6
        find("Help", "AXHeading")
        capture("help" + suffix)
        for (heading, name) in [("Set up Codex", "codex"), ("Set up Claude Desktop", "desktop"),
                                ("Set up Claude Code", "code"), ("My AI client won’t connect", "recovery")] {
            press(find(heading, "AXDisclosureTriangle"))
            guard visible().contains(where: { label($0).contains("Configure Automatically…") }) else {
                fail("Missing help for " + heading)
            }
            if name == "recovery" {
                guard visible().contains(where: { label($0).contains("Review Changes…") && label($0).contains("Review Removal…") }) else {
                    fail("Missing review help")
                }
            }
            capture("help-" + name + suffix)
            press(find(heading, "AXDisclosureTriangle"))
        }
        click("About Concordium")
        let description = elementSize(find("Use AI to plan and run games in Foundry VTT."))
        let compatibility = elementSize(find("Works with Foundry VTT 14"))
        guard description.height <= compatibility.height + 1, description.width <= 392 else {
            fail("About description must fit one line at the normal panel width")
        }
        print("About description", suffix, description, "reference line", compatibility.height)
        find("No Foundry module connected")
        find("View MIT License")
        capture("about" + suffix)
        try checkLicense(suffix)
        // The sheet leaves the AX tree before the dismissal animation ends.
        settleUI(0.5)
        key(13) // Command-W
        if windows().contains(where: { label($0) == "About Concordium" }) { fail("About stayed open") }
        key(20) // Command-3
        find("AI Clients", "AXHeading")
        find("Not configured")
        AXUIElementSetAttributeValue(app, "AXFrontmost" as CFString, kCFBooleanTrue)
        find("Configure Automatically…", "AXButton")
        capture("clients" + suffix)
        press(find("Manual setup", "AXDisclosureTriangle"))
        find("Copy file to edit")
        let copy = find("Copy settings")
        guard visible().contains(where: { label($0).contains("mcp_servers.concordium") && label($0).contains("--environment") }) else {
            fail("Incomplete manual registration")
        }
        capture("manual" + suffix)
        AXUIElementPerformAction(copy, "AXScrollToVisible" as CFString)
        if let bar = visible().first(where: { string($0, "AXRole") == "AXScrollBar" }) {
            AXUIElementSetAttributeValue(bar, "AXValue" as CFString, NSNumber(value: 1.0))
            settleUI()
            capture("snippet" + suffix)
        }
        press(find("Manual setup", "AXDisclosureTriangle"))
        try reviewRegistration(suffix)
        if theme == "Dark" {
            click("Review Removal…")
            confirm("Remove")
            find("Not configured")
        }
    }
    click("Overview")
    click("Stop Server")
    find("Cancel")
    key(53, command: false)
    find("Server, Running")
    click("Stop Server")
    confirm("Stop Server")
    find("Server, Stopped")
    capture("stopped")
    click("Settings")
    press(find("Advanced", "AXDisclosureTriangle"))
    let toggle = find("Allow local HTTP connections", "AXCheckBox")
    guard (attr(toggle, "AXEnabled") as? Bool) == true else { fail("HTTP disabled after stop") }
    press(toggle)
    click("Cancel")
    guard (attr(toggle, "AXValue") as? Int) == 0 else { fail("Cancel retained pending HTTP edits") }
    press(toggle)
    click("Save Changes")
    find("Settings saved.")
    click("Overview")
    click("Start Server")
    find("Server, Running")
    quit()
    try start()
    find("Open a world as GM")
    capture("restart")
    key(19)
    press(find("Advanced", "AXDisclosureTriangle"))
    guard (attr(find("Allow local HTTP connections", "AXCheckBox"), "AXValue") as? Int) == 1 else {
        fail("HTTP did not persist")
    }
    capture("http-persisted")
    click("AI Clients")
    find("Configured")
    let extra = find("Concordium, Server running, Waiting for Foundry", "AXMenuBarItem", menu: true)
    // Menu tracking can keep AXPress pending until the menu closes.
    // Assert the actual menu contents even when the AX call times out.
    AXUIElementSetMessagingTimeout(extra, 0.6)
    let result = AXUIElementPerformAction(extra, kAXPressAction as CFString)
    if result != .success && result != .cannotComplete { fail("Opening menu: \(result.rawValue)") }
    settleUI()
    if let bar = attr(app, "AXExtrasMenuBar") { log(bar as! AXUIElement) }
    capture("menu", menu: true)
    find("Show Concordium", "AXMenuItem", menu: true)
    find("About Concordium", "AXMenuItem", menu: true)
    press(find("Settings…", "AXMenuItem", menu: true))
    find("Settings", "AXHeading")
    quit()
    print("Installed keyboard, review, navigation, restart and menu checks passed.")
}

do { try walkthrough() } catch { print("Walkthrough failed", error); exit(1) }
