import { existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const HOME = homedir();

export const QS_CONFIG_DIR = process.env.QS_CONFIG_DIR ?? join(HOME, ".config", "qs");
export const QS_DATA_DIR = process.env.QS_DATA_DIR ?? join(HOME, ".local", "share", "qs");
export const QS_CACHE_DIR = process.env.QS_CACHE_DIR ?? join(HOME, ".cache", "qs");

export const QS_CONFIG_FILE = join(QS_CONFIG_DIR, "config.ts");

export const QS_AGENT_DIR = join(QS_DATA_DIR, "agent");
export const QS_SESSIONS_DIR = join(QS_DATA_DIR, "sessions");
export const QS_AUTH_FILE = join(QS_DATA_DIR, "auth.json");
export const QS_MODELS_FILE = join(QS_DATA_DIR, "models.json");

export function ensureDirs(): void {
  for (const d of [QS_CONFIG_DIR, QS_DATA_DIR, QS_CACHE_DIR, QS_AGENT_DIR, QS_SESSIONS_DIR]) {
    if (!existsSync(d)) mkdirSync(d, { recursive: true });
  }
}

export function dataPath(...segments: string[]): string {
  return join(QS_DATA_DIR, ...segments);
}

export function cachePath(...segments: string[]): string {
  return join(QS_CACHE_DIR, ...segments);
}
