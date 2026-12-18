export const defaultIdleTimeout = "5m";

export function idleMilliseconds(value: string) {
  const match = /^([1-9]\d*)(s|m|h)$/.exec(value);
  const ms = match && Number(match[1]) * (match[2] === "h" ? 3600000 : match[2] === "m" ? 60000 : 1000);
  if (!ms || ms > 2147483647)
    throw new Error("Use a positive idle timeout such as 30s, 5m or 1h (maximum 2147483647 ms).");
  return ms;
}

type Activity = "stdio" | "gm" | "companion" | "http" | "operations";

export class IdleShutdown {
  private readonly activity = { stdio: 0, gm: 0, companion: 0, http: 0, operations: 0 };
  private timer?: NodeJS.Timeout;
  private deadline?: string;
  private stopped = false;

  constructor(readonly timeoutMs: number, private readonly shutdown: () => void) {}

  start() {
    if (this.stopped || this.timer || Object.values(this.activity).some(Boolean)) return;
    this.deadline = new Date(Date.now() + this.timeoutMs).toISOString();
    this.timer = setTimeout(() => {
      this.close();
      this.shutdown();
    }, this.timeoutMs);
  }

  private cancel() {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.deadline = undefined;
  }

  hold(kind: Activity) {
    this.cancel();
    this.activity[kind]++;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.activity[kind]--;
      this.start();
    };
  }

  async track<T>(operation: () => Promise<T>) {
    const release = this.hold("operations");
    try { return await operation(); }
    finally { release(); }
  }

  status() {
    return { idleTimeoutMs: this.timeoutMs, idleShutdownAt: this.deadline ?? null, activity: { ...this.activity } };
  }

  close() {
    this.stopped = true;
    this.cancel();
  }
}
