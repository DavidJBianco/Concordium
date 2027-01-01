// Connection counts are diagnostic only. The companion owns the server lifetime.
export class ServerActivity {
  private readonly counts = { stdio: 0, gm: 0, http: 0, operations: 0 };

  private drained?: () => void;
  private shutdown?: Promise<void>;

  // Closing admission and observing outstanding work must be atomic. A
  // disconnected MCP caller may still have a write running in the GM tab.
  drain() {
    return this.shutdown ??= new Promise<void>(resolve => {
      if (!this.counts.operations) resolve();
      else this.drained = resolve;
    });
  }

  hold(kind: keyof typeof this.counts) {
    this.counts[kind]++;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.counts[kind]--;
      if (kind === "operations" && !this.counts.operations) this.drained?.();
    };
  }

  async track<T>(operation: () => Promise<T>) {
    if (this.shutdown) throw new Error("Server stopping. Operation not started.");
    const release = this.hold("operations");
    try { return await operation(); }
    finally { release(); }
  }

  status() {
    return { companion: 1, ...this.counts };
  }
}
