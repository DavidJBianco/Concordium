// Connection counts are diagnostic only. The companion owns the server lifetime.
export class ServerActivity {
  private readonly counts = { stdio: 0, gm: 0, http: 0, operations: 0 };

  hold(kind: keyof typeof this.counts) {
    this.counts[kind]++;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.counts[kind]--;
    };
  }

  async track<T>(operation: () => Promise<T>) {
    const release = this.hold("operations");
    try { return await operation(); }
    finally { release(); }
  }

  status() {
    return { companion: 1, ...this.counts };
  }
}
