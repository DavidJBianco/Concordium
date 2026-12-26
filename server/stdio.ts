import { once } from "node:events";
import { createConnection } from "node:net";
import { readControl, type LocalRequest } from "./local.js";

async function connect(endpoint: string) {
  const socket = createConnection(endpoint);
  try {
    await once(socket, "connect");
    return socket;
  } catch (error) {
    socket.destroy();
    if (!["ENOENT", "ECONNREFUSED"].includes((error as NodeJS.ErrnoException).code ?? "")) throw error;
  }
}

export async function requestServer(endpoint: string, profile: string, request: LocalRequest) {
  const socket = await connect(endpoint);
  const persistent = request.command === "stdio";
  if (!socket && persistent)
    throw new Error("Open the Concordium companion and choose Start Server, then reconnect your AI app.");
  if (!socket && ["pair", "forget", "match-uploads", "compatibility"].includes(request.command)) throw new Error("Start Concordium first.");
  if (!socket) return console.log(JSON.stringify({ running: false, profile }));
  socket.on("error", () => { process.exitCode = 1; });
  try {
    socket.write(JSON.stringify(request) + "\n");
    const reply = await readControl(socket, request.command === "match-uploads" ? 40000 : request.command === "compatibility" ? 12000 : undefined) as { error?: string; ok?: boolean; status?: unknown };
    if (reply.error) throw new Error(reply.error);
    if (reply.ok !== true) throw new Error("Unrecognized local server.");
    if (!persistent) {
      console.log(JSON.stringify(reply.status));
      socket.destroy();
      return;
    }
    socket.once("close", () => process.stdin.destroy());
    process.stdin.pipe(socket).pipe(process.stdout);
  } catch (error) {
    socket.destroy();
    throw error;
  }
}
