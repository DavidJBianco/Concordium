import { constants, fstatSync, openSync, writeSync } from "node:fs";
import path from "node:path";
import { parseArgs, parseEnv } from "node:util";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { CampaignWorkspace } from "./campaign-files.js";
import { checkout, installed, configFile, httpToken, privateDirectory, profileDirectory,
  openWorkspace, setup } from "./profile.js";
import { cli, environmentId, loadBundle } from "./environment.js";
import { claimEndpoint, localEndpoint, uploadMatch } from "./local.js";
import { idleMilliseconds } from "./idle.js";
import { requestServer } from "./stdio.js";

const usage = `Usage: node dist/server/cli.js COMMAND [--profile PATH]
  setup [--root PATH]                  Create private settings and campaign folder
  settings                             Show companion preferences and checkout details
  configure [--origin URL] [--http | --no-http]
  workspace show                       Print current and default campaign folders
  workspace select PATH                Use a workspace with Campaigns with optional System Rules and Assets
  workspace relocate PATH              Move both managed folders to a new workspace
  workspace use PATH                   Switch to an existing folder without moving files
  workspace move PATH                  Move the collection to a new folder after verification
  workspace reset                      Select the default folder without moving files
  stdio [--target NAME]                Connect to the running companion
  client-config [--target NAME]        Print a pinned stdio client registration
  client-config status|configure|replace|remove chatgpt|claude|claude-code [--project PATH] [--revision ID]
                                       Check or change this app's Concordium entry
  pair | forget                        Read a pending ID and code, or a saved ID, as JSON from stdin
  compatibility                        Recheck the connected GM tab
  status | stop                        Inspect or stop this environment's server
  storage test-bucket|connect-bucket  Check or save S3-compatible settings from standard input
  storage match-uploads              Match only the paired world's new upload setting
  storage check-files|publish-file   Review a page or publish one reviewed asset
  storage fix-files                  Repair one batch in the confirmed bucket or folder
  storage remove-bucket              Remove one reviewed mapping from standard input
  storage campaigns [NAME]           List campaign folders or create one and list folders
  storage test-spaces                  Test unsaved details from JSON on standard input
  storage connect-spaces               Recheck and save a bucket from JSON on standard input
  storage test CAMPAIGN                Test a saved bucket without changing it
  storage check|check-write CAMPAIGN   Audit a configured bucket
  storage plan|apply|rotate FILE       Use a private administration request

Connection options for stdio and client-config:
  [--origin URL] [--http] [--port NUMBER]`;

async function fallbackOrigin() {
  if (installed) return undefined;
  return process.env.FOUNDRY_ORIGIN ??
    parseEnv(await readFile(path.join(checkout, ".env"), "utf8").catch(error => {
      if (error.code !== "ENOENT") throw error;
      return "";
    })).FOUNDRY_ORIGIN;
}

// Stable child process contract with the native supervisor. Never expose paths,
// OS diagnostics, account data or configuration values in startup failures.
const startupProblems = {
  owner: [20, "Use the Concordium companion to start the server."],
  duplicate: [21, "Another Concordium server is active. Stop it from its own checkout and profile first."],
  stale: [22, "Stale registration. Configure the client again in the intended copy of Concordium."],
  EADDRINUSE: [23, "The local port is in use. Stop the previous server first."],
  EACCES: [24, "EACCES. Check access to the server folders."],
  ENOSPC: [25, "ENOSPC. Free disk space and try again."],
  ENOENT: [26, "ENOENT. Check the campaign folder and installation."],
  settings: [27, "Check the server settings and private profile."],
  failed: [28, "Could not start the companion server."]
} as const;
class LaunchError extends Error {
  constructor(readonly kind: keyof typeof startupProblems) { super(startupProblems[kind][1]); }
}
let starting = false;
async function main() {
  const { values, positionals: [command, ...args] } = parseArgs({
    allowPositionals: true,
    options: {
      profile: { type: "string" }, root: { type: "string" }, origin: { type: "string" },
      "idle-timeout": { type: "string" }, workspace: { type: "boolean" }, "storage-only": { type: "boolean" },
      "no-http": { type: "boolean" }, port: { type: "string" }, http: { type: "boolean" }, help: { type: "boolean" },
      project: { type: "string" }, revision: { type: "string" },
      target: { type: "string" }, environment: { type: "string" }, "owner-pid": { type: "string" }
    }
  });
  starting = command === "companion-server";
  if (values.help || !command) return console.log(usage);
  if (command === "serve" || command === "keep-alive")
    throw new Error("Open the Concordium companion and choose Start Server.");
  if (values["storage-only"])
    throw new Error("Storage-only mode has been retired. Review the campaign root before regenerating client-config. All connections now have workspace access.");
  // Keep accepting older --workspace registrations, but omit the redundant flag in new ones.
  const startup = ["origin", "workspace", "idle-timeout", "http", "port"];
  const valid = new Map([
    ["setup", ["root"]], ["stdio", [...startup, "target"]],
    ["client-config", [...startup, "target", "project", "revision"]], ["companion-server", ["owner-pid", "origin", "port", "http"]], ["storage", []], ["workspace", []],
    ["settings", []], ["configure", ["origin", "http", "no-http"]],
    ["pair", []], ["forget", []], ["status", []], ["compatibility", []], ["stop", []]
  ]);
  const flags = valid.get(command);
  if (!flags || Object.keys(values).some(k => !["profile", "environment", ...flags].includes(k)) ||
      (command !== "storage" && command !== "workspace" && command !== "client-config" && args.length))
    throw new Error(usage);

  const profile = await privateDirectory(path.resolve(values.profile ?? profileDirectory()));
  const environment = await environmentId(profile);
  if (values.environment !== undefined && values.environment !== environment)
    throw new LaunchError("stale");
  if (command === "setup") {
    const root = await setup(profile, values.root);
    console.log("Config:", configFile(profile), "\nCampaigns:", root);
    return;
  }
  if (command === "settings" || command === "configure") {
    const { configure, preferences, workspaceInfo } = await import("./workspace-admin.js");
    if (command === "configure") {
      if (values.http && values["no-http"]) throw new Error("Choose either --http or --no-http.");
      const patch = {
        ...(values.origin !== undefined && { origin: values.origin }),
        ...((values.http || values["no-http"]) && { http: !!values.http })
      };
      if (!Object.keys(patch).length) throw new Error(usage);
      const lock = await claimEndpoint(await localEndpoint());
      if (!lock) throw new Error("Stop the active Concordium server before changing settings.");
      try { await configure(profile, patch); } finally { lock.close(); }
      return;
    }
    const prefs = await preferences(profile);
    const fallback = prefs.origin ?? await fallbackOrigin();
    // Never print an invalid .env value (it could contain user info or a token).
    const { validateOrigin } = await import("./campaign-paths.js");
    let origin = "";
    try { if (fallback) origin = validateOrigin(fallback); } catch {}
    const { build, skills } = await loadBundle();
    const { protocol, features } = await import("../shared/bridge-protocol.js");
    console.log(JSON.stringify({ ...await workspaceInfo(profile), ...prefs, origin, profile, environment,
      cli, build, protocol, features, skills: skills.map(skill => skill.name) }));
    return;
  }
  if (command === "workspace") {
    const [action, folder] = args;
    const { workspaceInfo, changeWorkspace } = await import("./workspace-admin.js");
    if (action === "show" && args.length === 1)
      return console.log(JSON.stringify(await workspaceInfo(profile), null, 2));
    if (action !== "use" && action !== "move" && action !== "reset" && action !== "select" && action !== "relocate") throw new Error(usage);
    if (action === "reset" ? args.length !== 1 : args.length !== 2 || !folder) throw new Error(usage);
    const destination = folder && path.resolve(folder);
    const lock = await claimEndpoint(await localEndpoint());
    if (!lock) throw new Error("Stop the active Concordium server before changing the workspace.");
    try {
      const result = await changeWorkspace(profile, action, destination);
      console.log(JSON.stringify(result, null, 2));
    } finally { lock.close(); }
    return;
  }
  if (command === "storage") {
    if (args[0] === "campaigns" && args.length <= 2) {
      const { campaignFolders } = await import("./workspace-admin.js");
      console.log(JSON.stringify(await campaignFolders(profile, args[1])));
      return;
    }
    if (["test-spaces", "connect-spaces", "test-bucket", "connect-bucket", "remove-bucket", "match-uploads", "check-files", "publish-file", "fix-files"].includes(args[0]) && args.length === 1) {
      if (process.stdin.isTTY) throw new Error("Use Storage in the companion to enter your key privately.");
      let input = "";
      process.stdin.setEncoding("utf8");
      for await (const chunk of process.stdin) {
        input += chunk;
        if (input.length > 4096) throw new Error("Invalid storage settings.");
      }
      if (args[0] === "match-uploads") {
        const match = uploadMatch.parse(JSON.parse(input));
        return requestServer(await localEndpoint(), profile, { command: "match-uploads", match, version: 1, environment });
      }
      if (["check-files", "publish-file", "fix-files"].includes(args[0])) {
        const { checkFiles, publishFile, fixFiles } = await import("./file-access.js");
        const action = args[0] === "fix-files" ? fixFiles : args[0] === "check-files" ? checkFiles : publishFile;
        console.log(JSON.stringify(await action(profile, JSON.parse(input))));
        return;
      }
      const { connectSpaces, connectBucket, removeBucket } = await import("./storage-admin.js");
      if (args[0] === "test-bucket") {
        console.log(JSON.stringify(await connectBucket(profile, JSON.parse(input), false)));
        return;
      }
      if (args[0] === "test-spaces") {
        console.log(JSON.stringify(await connectSpaces(profile, JSON.parse(input), "test")));
        return;
      }
      const lock = await claimEndpoint(await localEndpoint());
      if (!lock) throw new Error("Stop the active Concordium server before changing settings.");
      try {
        const data = JSON.parse(input);
        const result = args[0] === "remove-bucket" ? await removeBucket(profile, data) :
          args[0] === "connect-bucket" ? await connectBucket(profile, data, true) : await connectSpaces(profile, data);
        console.log(JSON.stringify(result));
      }
      finally { lock.close(); }
      return;
    }
    if (args.length !== 2 || !["plan", "apply", "rotate", "test", "check", "check-write"].includes(args[0]))
      throw new Error(usage);
    const { main: administer } = await import("./storage-admin.js");
    return administer([args[0], configFile(profile), args[1]]);
  }

  if (command === "pair" || command === "forget") {
    if (process.stdin.isTTY) throw new Error("Open Paired Worlds in the companion.");
    let input = "";
    for await (const part of process.stdin) {
      input += part;
      if (input.length > 512) throw new Error("Invalid pairing details.");
    }
    let details;
    try {
      details = z.strictObject({ id: z.uuid(), code: command === "pair" ? z.string().regex(/^\d{6}$/) : z.undefined().optional() }).parse(JSON.parse(input));
    } catch { throw new Error("Check the pairing request and six-digit code."); }
    return requestServer(await localEndpoint(), profile, { command, version: 1, environment, ...details });
  }
  if (command === "status" || command === "compatibility" || command === "stop")
    return requestServer(await localEndpoint(), profile, { command, version: 1, environment });

  const timeout = values["idle-timeout"];
  if (timeout !== undefined) idleMilliseconds(timeout); // Older registrations may still pass this.
  const port = values.port === undefined ? undefined : Number(values.port);
  if (port !== undefined && (!Number.isInteger(port) || port < 0 || port > 65535)) throw new Error("Invalid port.");
  const { target, http } = values;
  if (target !== undefined && !/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(target)) throw new Error("Invalid target name.");
  const bundle = await loadBundle();
  if (command === "client-config") {
    const launch = ["--profile", profile, "--environment", environment];
    if (http) launch.push("--http");
    if (port !== undefined) launch.push("--port", String(port));
    if (values.origin !== undefined) launch.push("--origin", values.origin);
    if (target) launch.push("--target", target);
    const registration = { command: process.execPath, args: [cli, "stdio", ...launch] };
    if (args.length) {
      const [action, client] = args;
      if (args.length !== 2 || launch.length !== 4 || values.workspace ||
          (action !== "status" && action !== "configure" && action !== "replace" && action !== "remove") ||
          (client !== "chatgpt" && client !== "claude" && client !== "claude-code")) throw new Error(usage);
      const { clientSettings } = await import("./client-settings.js");
      return console.log(JSON.stringify(await clientSettings(client, action, registration, profile, values.revision, values.project)));
    }
    if (values.revision !== undefined || values.project !== undefined) throw new Error(usage);
    return console.log(JSON.stringify({ mcpServers: { concordium: registration } }, null, 2));
  }
  if (command === "stdio") {
    return requestServer(await localEndpoint(), profile, {
      version: 1, environment, command,
      build: bundle.build, http, port, origin: values.origin, target
    });
  }

  // Only the companion starts a server. Its private input pipe closes on
  // normal quit, a crash or force quit. Never detach or inherit an MCP stream.
  const input = fstatSync(0);
  if (command !== "companion-server" || values["owner-pid"] !== String(process.ppid) ||
      !(input.isFIFO() || input.isSocket()))
    throw new LaunchError("owner");
  const endpoint = await localEndpoint();
  const lock = await claimEndpoint(endpoint);
  if (!lock) throw new LaunchError("duplicate");
  // Keep the OS lock for the entire lifetime of this process.
  process.once("exit", () => lock.close());
  const { settings, root } = await openWorkspace(profile);
  // Legacy preferences remain readable for existing registrations. Only an
  // explicit launch flag restricts the server to one site and named targets.
  const origin = values.origin ?? settings.origin;
  const workspace = new CampaignWorkspace(settings, root);
  const backups = await privateDirectory(path.join(profile, "backups"));
  const tokenFile = (http ?? settings.http) ? path.join(profile, "http-" + environment + ".token") : undefined;
  const token = tokenFile ? await httpToken(tokenFile) : undefined;
  const { serve } = await import("./index.js");
  const fd = openSync(path.join(profile, "server.log"),
    constants.O_WRONLY | constants.O_CREAT | constants.O_APPEND | constants.O_NOFOLLOW, 0o600);
  const info = fstatSync(fd);
  if (!info.isFile() || info.uid !== process.getuid?.() || (info.mode & 0o077))
    throw new Error("Expected a private server.log in this profile.");
  const log = (message: string) => {
    try { writeSync(fd, message + "\n"); }
    catch { /* A full log volume must not take down an active GM connection. */ }
  };
  log((installed ? "Installed profile: " : "Development profile: ") + profile);
  if (tokenFile) log("HTTP bearer credential file: " + tokenFile);
  await serve({ origin, pinnedOrigin: values.origin, port: port ?? 8765, backups, workspace, token, socketPath: endpoint,
    bundle, environment, profile, tokenFile, log, companionPid: Number(values["owner-pid"]) });
}

main().catch(error => {
  if (starting) {
    const code: unknown = error?.code;
    const kind: keyof typeof startupProblems = error instanceof LaunchError ? error.kind :
      code === "EACCES" || code === "EPERM" ? "EACCES" :
      code === "EADDRINUSE" || code === "ENOSPC" || code === "ENOENT" ? code :
      error instanceof z.ZodError || error instanceof SyntaxError ? "settings" : "failed";
    const [status, message] = startupProblems[kind];
    console.error("Concordium:", message);
    process.exitCode = status;
    return;
  }
  const detail = error instanceof z.ZodError
    ? "Invalid settings or request fields: " + error.issues.map(i => i.path.join(".") || "root").join(", ")
    : error instanceof SyntaxError ? "Invalid settings or request syntax."
    : error?.code === "ERR_INVALID_URL" ? "Expected a valid origin URL."
    : error?.code === "EADDRINUSE" ? "The local port is in use. Stop the previous server first."
    : error?.$metadata || error?.cause || error instanceof TypeError ? error.name : error.message;
  console.error("Concordium:", detail);
  process.exitCode = 1;
});
