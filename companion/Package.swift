// swift-tools-version: 5.9
import PackageDescription

// The build stages this manifest and the selected entry point in dist/<project>.
let package = Package(
    name: "Concordium",
    platforms: [.macOS("15.0")],
    dependencies: [.package(path: "../../node_modules/artificium-desktop")],
    targets: [
        .executableTarget(name: "Concordium", dependencies: [
            .product(name: "ArtificiumDesktop", package: "artificium-desktop"),
            .product(name: "ArtificiumUI", package: "artificium-desktop")
        ], path: "Sources")
    ]
)
