export { lookup, permittedOperations, validateInput } from "../shared/systems.js";
import type { Adapter } from "./adapters.js";
export declare const installed: (Adapter & { fingerprint: string })[];
