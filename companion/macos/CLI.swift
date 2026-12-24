import Foundation

struct Settings: Decodable {
    struct Library: Decodable {
        let campaign, bucket, prefix, provider, region: String
        let revision, signingRegion: String
        let endpoint, publicBaseUrl: String?
        let forcePathStyle: Bool
        let publicUploads: Bool

        var providerName: String {
            switch provider {
            case "spaces": "DigitalOcean Spaces"
            case "aws": "Amazon S3"
            default: "S3-compatible storage"
            }
        }
    }
    let libraries: [Library]
    let origin, campaignRoot, defaultRoot, profile, cli, build: String
    let http, configured: Bool
    let protocolNumber: Int
    let skills, features: [String]
    enum CodingKeys: String, CodingKey {
        case origin, campaignRoot, defaultRoot, profile, cli, build, http, configured, skills, features, libraries
        case protocolNumber = "protocol"
    }
}
struct Status: Decodable {
    struct Device: Decodable, Identifiable {
        let id, world, origin, name: String
        let lastSeen: String?
    }
    struct Library: Decodable {
        let provider: String
        let bucket, prefix, region, endpoint, publicBaseUrl: String?
        let forcePathStyle, objectPublicRead: Bool?
    }
    struct Bridge: Decodable {
        let id, name, storageState, campaign, campaignHint: String?
        let library: Library?
        let pending: Device?
        let paired: [Device]?
        let connected: Bool
        let serverVersion: String
        let serverBuildNumber: Int?
        let moduleVersion, moduleProductVersion, world, system, issue: String?
        let systemVersion, adapterVersion, adapterSupport, adapterReason, compatibilityReport: String?
        let moduleProtocol: Int?
        let features: [String]?
    }
    let running: Bool
    let bridge: Bridge?
    let origin, build, tokenFile: String?
    let port, pid: Int?
    let activity: [String: Int]?
    let http: Bool?
}
struct CLIError: LocalizedError {
    let message: String
    var errorDescription: String? { message }
}

struct ClientSettings: Decodable {
    enum State: String, Decodable { case configured, missing, different }
    enum Action: String { case status, configure, remove }
    let state: State
    let file: String
    let changed: Bool
}

// The launcher supplies a single pinned registration. Never resolve a CLI via PATH.
struct CLI: Sendable {
    struct Registration: Decodable {
        let command: String
        let args: [String]
    }
    let registration: Registration
    let json: String
    let toml: String
    let checkout: URL
    init(_ json: String, bundle: URL = Bundle.main.bundleURL) throws {
        let decoded = try JSONDecoder().decode([String: [String: Registration]].self, from: Data(json.utf8))
        let executable = bundle.resolvingSymlinksInPath()
        let dist = executable.deletingLastPathComponent()
        guard let r = decoded["mcpServers"]?["concordium"], r.args.count == 6,
              r.command.hasPrefix("/"), r.args[0] == dist.appendingPathComponent("server/cli.js").path,
              r.args[1] == "stdio", r.args[2] == "--profile", r.args[4] == "--environment" else {
            throw CLIError(message: "Launch from this checkout using npm run companion.")
        }
        registration = r
        checkout = dist.deletingLastPathComponent()

        // Both clients accept quoted strings and arrays. Keep each flag beside
        // its value so the whole registration is easy to select or copy.
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.withoutEscapingSlashes]
        func quote(_ item: String) throws -> String {
            String(decoding: try encoder.encode(item), as: UTF8.self)
        }
        let command = try quote(r.command)
        let args = try r.args.map(quote)
        let pairs = stride(from: 0, to: args.count, by: 2).map { args[$0] + ", " + args[$0 + 1] }
        toml = """
        [mcp_servers.concordium]
        command = \(command)
        args = [
          \(pairs.joined(separator: ",\n  "))
        ]
        """
        self.json = """
        {
          "mcpServers": {
            "concordium": {
              "command": \(command),
              "args": [\(pairs.joined(separator: ",\n               "))]
            }
          }
        }
        """
    }
    func process(_ args: [String]) throws -> Process {
        let cli = URL(fileURLWithPath: registration.args[0])
        guard cli.resolvingSymlinksInPath().path == cli.path, FileManager.default.fileExists(atPath: cli.path) else {
            throw CLIError(message: "Rebuild the CLI in " + checkout.path)
        }
        let p = Process()
        p.executableURL = URL(fileURLWithPath: registration.command)
        p.arguments = [cli.path] + args + registration.args.dropFirst(2)
        p.currentDirectoryURL = checkout
        return p
    }
    func run(_ args: [String], input: Data? = nil) async throws -> Data {
        try await Task.detached {
            let p = try process(args)
            let output = Pipe(), errors = Pipe()
            p.standardOutput = output
            p.standardError = errors
            if let input {
                // Small, bounded setup messages fit in the pipe before launch.
                // Keep credentials out of process arguments and temporary files.
                guard input.count <= 4096 else { throw CLIError(message: "Invalid storage settings.") }
                let pipe = Pipe()
                try pipe.fileHandleForWriting.write(contentsOf: input)
                try pipe.fileHandleForWriting.close()
                p.standardInput = pipe
            } else {
                p.standardInput = FileHandle.nullDevice
            }
            try p.run()
            let data = output.fileHandleForReading.readDataToEndOfFile()
            let message = errors.fileHandleForReading.readDataToEndOfFile()
            p.waitUntilExit()
            guard p.terminationStatus == 0 else {
                throw CLIError(message: String(decoding: message, as: UTF8.self))
            }
            return data
        }.value
    }
    func read<T: Decodable>(_ type: T.Type, _ command: String) async throws -> T {
        try JSONDecoder().decode(type, from: await run([command]))
    }
    func clientSettings(_ action: ClientSettings.Action, claude: Bool) async throws -> ClientSettings {
        let data = try await run(["client-config", action.rawValue, claude ? "claude" : "chatgpt"])
        return try JSONDecoder().decode(ClientSettings.self, from: data)
    }
}
