// Types only. Foundry loads the compiled module directly, without Node dependencies.
export type AssetUse = { uuid: string; field: string; reference: string; locked: boolean };
export type DependencyScan = {
  world: string;
  uses: AssetUse[];
  errors: string[];
  unchecked: string[];
  truncated: boolean;
};
export type AssetCommand =
  | { action: "asset_picker_access"; world: string; bucket: string; prefix: string }
  | {
      action: "asset_io";
      world: string;
      op:
        | "list"
        | "startRead"
        | "chunk"
        | "choose"
        | "status"
        | "startWrite"
        | "append"
        | "finish"
        | "release"
        | "folder";
      path?: string;
      transfer?: string;
      offset?: number;
      bytes?: string;
      size?: number;
      mime?: string;
      destination?: string;
      maxBytes?: number;
      download?: boolean;
    }
  | {
      action: "asset_scan";
      inventory?: boolean;
      readiness?: boolean;
      world: string;
      source?: string;
      scene?: string;
      packs?: string[];
      replacements?: Record<string, string>;
    }
  | { action: "asset_repair"; world: string; review: string; undo: boolean };
