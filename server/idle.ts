// Accept legacy profiles and pinned registrations without using their old timeout.
export function idleMilliseconds(value: string) {
  const match = /^([1-9]\d*)(s|m|h)$/.exec(value);
  const ms = match && Number(match[1]) * (match[2] === "h" ? 3600000 : match[2] === "m" ? 60000 : 1000);
  if (!ms || ms > 2147483647)
    throw new Error("Use a positive idle timeout such as 30s, 5m or 1h (maximum 2147483647 ms).");
  return ms;
}
