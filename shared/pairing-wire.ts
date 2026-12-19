import { SRPClientSession, SRPServerSession, SRPParameters, SRPRoutines, createVerifierAndSalt, bigIntToArrayBuffer } from "tssrp6a";

export interface Identity {
  protocol: number; version: string; environment: string; world: string; system: string;
  user: string; name: string; id: string; mode: "pair" | "resume"; features: readonly string[];
}
export function binding(origin: string, p: Identity) {
  return JSON.stringify(["Concordium", origin, p.world, p.user, p.id, p.environment, p.protocol,
    p.mode, p.system, p.name, p.version, p.features]);
}

const routines = new SRPRoutines(new SRPParameters(SRPParameters.PrimeGroup[2048], SRPParameters.H.SHA512));
function number(value: unknown) {
  if (typeof value !== "string" || !/^[1-9a-f][0-9a-f]{0,511}$/.test(value)) throw Error();
  return BigInt("0x" + value);
}
export async function challenge(context: string, password: string) {
  const { s, v } = await createVerifierAndSalt(routines, context, context + password);
  const step = await new SRPServerSession(routines).step1(context, s, v);
  return {
    message: { type: "challenge", salt: s.toString(16), B: step.B.toString(16) },
    async verify(proof: { A: string; M1: string }) {
      const A = number(proof.A);
      const M2 = await step.step2(A, number(proof.M1));
      return { message: { type: "proof", M2: M2.toString(16) },
        channel: await channel(await step.sessionKey(A), context, true) };
    }
  };
}
export async function answer(context: string, password: string, request: {salt: string; B: string}) {
  const step = await (await new SRPClientSession(routines).step1(context, context + password))
    .step2(number(request.salt), number(request.B));
  return {
    message: { type: "answer", A: step.A.toString(16), M1: step.M1.toString(16) },
    async verify(proof: { M2: string }) {
      await step.step3(number(proof.M2));
      return channel(step.S, context, false);
    }
  };
}

function encode(data: ArrayBuffer) {
  const bytes = new Uint8Array(data);
  let s = "";
  for (let i = 0; i < bytes.length; i += 32768)
    s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
}
const utf8 = new TextEncoder();
export type Channel = Awaited<ReturnType<typeof channel>>;
// WebSockets are ordered. Use independent keys and implicit sequence numbers for
// each direction. A missing, repeated or invalid record ends the entire session.
async function channel(session: bigint, context: string, server: boolean) {
  const api = crypto.subtle;
  const key = await api.importKey("raw", bigIntToArrayBuffer(session), "HKDF", false, ["deriveBits", "deriveKey"]);
  const params = (label: string) => ({ name: "HKDF", hash: "SHA-256", salt: utf8.encode(context), info: utf8.encode(label) });
  const traffic = (label: string) => api.deriveKey(params(label), key,
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  const [outbound, inbound, secret] = await Promise.all([
    traffic(server ? "command" : "reply"), traffic(server ? "reply" : "command"),
    api.deriveBits(params("pairing"), key, 256)
  ]);
  function counter() {
    let i = 0n;
    return () => {
      const iv = new Uint8Array(12);
      new DataView(iv.buffer).setBigUint64(4, i++);
      return { name: "AES-GCM", iv };
    };
  }
  const send = counter(), receive = counter();
  let outgoing = Promise.resolve();
  return {
    secret: encode(secret),
    send(write: (text: string) => void, data: unknown) {
      const payload = utf8.encode(JSON.stringify(data));
      return outgoing = outgoing.then(async () => write(encode(await api.encrypt(send(), outbound, payload))));
    },
    async read(data: string) {
      const raw = atob(data);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      return JSON.parse(new TextDecoder().decode(await api.decrypt(receive(), inbound, bytes)));
    }
  };
}
