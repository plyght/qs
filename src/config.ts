import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { QS_CONFIG_FILE } from "./paths.ts";

export interface FffConfig {
  enabled: boolean;
  walker: "fd" | "bun";
  roots: string[];
  followSymlinks: boolean;
  hidden: boolean;
}

export interface ExtensionToggles {
  subagents: boolean;
  webAccess: boolean;
  vim: boolean;
  rewind: boolean;
  fff: boolean;
  processes: boolean;
  btw: boolean;
  askUser: boolean;
  memory: boolean;
  free: boolean;
  collapseTools: boolean;
  footer: boolean;
}

export type CustomizeFn = (api: ExtensionAPI) => void | Promise<void>;

export interface ToolMiddlewareContext {
  toolName: string;
  toolCallId: string;
  params: unknown;
}

export type ToolResult = { content: Array<{ type: "text"; text: string }>; details: unknown };

export type ToolMiddleware = (
  ctx: ToolMiddlewareContext,
  next: () => Promise<ToolResult>,
) => Promise<ToolResult>;

export interface ToolsConfig {
  disable?: string[];
  middleware?: Record<string, ToolMiddleware>;
}

export interface QsConfig {
  model?: string;
  thinkingLevel?: "off" | "low" | "medium" | "high";
  extensions: ExtensionToggles;
  fff: FffConfig;
  tools?: ToolsConfig;
  customize?: Partial<Record<keyof ExtensionToggles, CustomizeFn>>;
  systemPromptAppend?: string;
}

export const DEFAULT_CONFIG: QsConfig = {
  thinkingLevel: "medium",
  extensions: {
    subagents: true,
    webAccess: true,
    vim: true,
    rewind: true,
    fff: true,
    processes: true,
    btw: true,
    askUser: true,
    memory: true,
    free: true,
    collapseTools: true,
    footer: true,
  },
  fff: {
    enabled: true,
    walker: "fd",
    roots: [],
    followSymlinks: false,
    hidden: true,
  },
};

export async function loadConfig(): Promise<QsConfig> {
  if (!existsSync(QS_CONFIG_FILE)) {
    return DEFAULT_CONFIG;
  }
  try {
    const mod = await import(pathToFileURL(QS_CONFIG_FILE).href);
    const user = (mod.default ?? mod.config ?? {}) as Partial<QsConfig>;
    return mergeConfig(DEFAULT_CONFIG, user);
  } catch (err) {
    console.error(`qs: failed to load ${QS_CONFIG_FILE}: ${(err as Error).message}`);
    return DEFAULT_CONFIG;
  }
}

function mergeConfig(base: QsConfig, user: Partial<QsConfig>): QsConfig {
  return {
    ...base,
    ...user,
    extensions: { ...base.extensions, ...(user.extensions ?? {}) },
    fff: { ...base.fff, ...(user.fff ?? {}) },
    customize: { ...(base.customize ?? {}), ...(user.customize ?? {}) },
  };
}
