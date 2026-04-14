import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { ExtensionFactory } from "@mariozechner/pi-coding-agent";
import { QS_CONFIG_DIR } from "./paths.ts";

export interface LoadedPatches {
  factories: ExtensionFactory[];
  files: string[];
  errors: Array<{ file: string; error: string }>;
}

const dynamicImport = (specifier: string): Promise<unknown> => {
  return import(/* @vite-ignore */ specifier);
};

export async function loadPatches(): Promise<LoadedPatches> {
  const dir = join(QS_CONFIG_DIR, "patches");
  const result: LoadedPatches = { factories: [], files: [], errors: [] };
  if (!existsSync(dir)) return result;

  let entries: string[] = [];
  try {
    entries = readdirSync(dir).filter((f) => f.endsWith(".ts") || f.endsWith(".js") || f.endsWith(".mjs"));
  } catch (err) {
    result.errors.push({ file: dir, error: (err as Error).message });
    return result;
  }

  entries.sort();

  for (const entry of entries) {
    const fullPath = join(dir, entry);
    try {
      const mod = (await dynamicImport(fullPath)) as { default?: ExtensionFactory } | ExtensionFactory;
      const factory = (mod as { default?: ExtensionFactory }).default ?? (mod as ExtensionFactory);
      if (typeof factory !== "function") {
        result.errors.push({ file: entry, error: "patch did not export a default factory function" });
        continue;
      }
      result.factories.push(factory);
      result.files.push(entry);
    } catch (err) {
      result.errors.push({ file: entry, error: (err as Error).message });
    }
  }

  return result;
}
