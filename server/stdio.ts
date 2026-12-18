import { createConnection } from "node:net";

// Linux abstract sockets live inside the container's network namespace and
// disappear with their listener, including after an unclean shutdown.
export const stdioSocket = "\0concordium-stdio";

if (import.meta.main) {
  const session = createConnection(stdioSocket);
  session.once("connect", () => {
    process.stdin.pipe(session).pipe(process.stdout);
  });
  session.once("error", error => {
    console.error("Could not attach to Concordium's stdio listener:", error.message);
    process.exitCode = 1;
  });
  session.once("close", () => process.stdin.destroy());
}
