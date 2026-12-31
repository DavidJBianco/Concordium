declare module "@foundryvtt/foundryvtt-cli" {
  export function compilePack(src: string, dest: string): Promise<void>;
  export function extractPack(
    src: string,
    dest: string,
    options: {
      omitVolatile: boolean;
      transformName: () => string;
    },
  ): Promise<void>;
}
