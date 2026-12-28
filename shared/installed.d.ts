import type { Contract } from "./systems.js";
export type InstalledContract = Contract & {
  fingerprint: string;
  guideText: string;
  skills: { id: string; description: string; text: string }[];
};
export declare const installed: InstalledContract[];
export declare const skillFiles: { id: string; name: string; description: string }[];
