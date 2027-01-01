import { homedir } from "node:os";
import path from "node:path";
import { applyClient, inspectClient, clientFile as resolveClientFile, type Action, type Setup } from "artificium-clients";

type Client = "chatgpt" | "claude" | "claude-code";
type Registration = { command: string, args: string[] };

function destination(client: Client, project?: string, env = process.env, home = homedir()) {
  if (client === "claude-code") {
    if (!project || !path.isAbsolute(project)) throw new Error("Select a Claude Code project folder.");
    return { client, project } as const;
  }
  if (project !== undefined) throw new Error("Only Claude Code accepts a project folder.");
  if (client === "claude") return { client: "claude-desktop", home } as const;
  if (env.CODEX_HOME && !path.isAbsolute(env.CODEX_HOME)) throw new Error("Set CODEX_HOME to a full folder path before continuing.");
  return { client: "codex", home, codexHome: env.CODEX_HOME || undefined } as const;
}

// The editor targets macOS. Preserve platform-specific paths for manual setup.
export function clientFile(client: Client, env = process.env, home = homedir(), platform = process.platform) {
  if (platform === "darwin") return resolveClientFile(destination(client, undefined, env, home));
  const paths = platform === "win32" ? path.win32 : path.posix;
  if (client === "chatgpt") return paths.join(env.CODEX_HOME || paths.join(home, ".codex"), "config.toml");
  const base = platform === "win32" ? env.APPDATA || paths.join(home, "AppData", "Roaming")
    : env.XDG_CONFIG_HOME || paths.join(home, ".config");
  return paths.join(base, "Claude", "claude_desktop_config.json");
}

// This helper runs in the short-lived CLI only. Never send file contents,
// backups or parser errors to the UI. HTTP requires independent token delivery.
export async function clientSettings(client: Client, action: Action | "status", registration: Registration,
  profile: string, revision?: string, project?: string) {
  if (process.platform !== "darwin" && client === "claude")
    throw new Error("Use manual Claude Desktop configuration outside macOS.");
  const setup: Setup = { ...destination(client, project), name: "concordium",
    connection: { transport: "stdio", ...registration } };
  let review;
  try { review = inspectClient(setup); }
  catch {
    const recovery = client === "chatgpt" ? "" :
      " Back up the file privately. If intentionally empty, enter {} and check again.";
    throw new Error("Concordium couldn’t safely read or update the settings. Check the format and permissions. Linked files and read-only files require manual setup. Nothing was changed." + recovery);
  }
  if (action === "status") return { ...review, changed: false };
  if (action === "replace" && !revision) throw new Error("Review the different registration before replacing it.");
  if (review.state === "different" && action !== "replace")
    throw new Error("Another registration uses this name. Review it before replacing it.");
  const result = applyClient(setup, revision ?? review.revision, action, path.join(profile, "client-backups"));
  return { file: result.file, state: result.state, revision: result.revision, changed: result.state !== review.state };
}
