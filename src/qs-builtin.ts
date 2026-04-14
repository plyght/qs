import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { ExtensionAPI, ExtensionFactory } from "@mariozechner/pi-coding-agent";
import { QS_CACHE_DIR, QS_CONFIG_DIR, QS_CONFIG_FILE, QS_DATA_DIR } from "./paths.ts";

const STARTER_CONFIG = `import type { QsConfig } from "qs/src/config.ts";

const config: Partial<QsConfig> = {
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
  tools: {
    disable: [],
    middleware: {},
  },
  customize: {},
};

export default config;
`;


export interface QsBuiltinStatus {
  version: string;
  loadedExtensions: string[];
  extensionErrors: Array<{ label: string; error: string }>;
  patchFiles: string[];
  patchErrors: Array<{ file: string; error: string }>;
  fffEnabled: boolean;
}

export function createQsBuiltin(status: QsBuiltinStatus): ExtensionFactory {
  return (pi: ExtensionAPI) => {
    pi.registerCommand("qs-doctor", {
      description: "qs diagnostic report — extensions, tools, paths, errors",
      handler: async (_args, ctx) => {
        const tools = pi.getAllTools();
        const toolNames = tools
          .map((t: unknown) => {
            const obj = t as { definition?: { name?: string }; name?: string };
            return obj.definition?.name ?? obj.name ?? String(t);
          })
          .sort();
        const lines: string[] = [];
        lines.push(`qs ${status.version}`);
        lines.push(``);
        lines.push(`extensions loaded: ${status.loadedExtensions.length}`);
        for (const label of status.loadedExtensions) lines.push(`  ✓ ${label}`);
        if (status.extensionErrors.length > 0) {
          lines.push(``);
          lines.push(`extension errors: ${status.extensionErrors.length}`);
          for (const e of status.extensionErrors) lines.push(`  ✗ ${e.label}: ${e.error}`);
        }
        lines.push(``);
        lines.push(`patches: ${status.patchFiles.length}`);
        for (const f of status.patchFiles) lines.push(`  · ${f}`);
        if (status.patchErrors.length > 0) {
          lines.push(``);
          lines.push(`patch errors: ${status.patchErrors.length}`);
          for (const e of status.patchErrors) lines.push(`  ✗ ${e.file}: ${e.error}`);
        }
        lines.push(``);
        lines.push(`tools (${toolNames.length}):`);
        for (const n of toolNames) lines.push(`  - ${n}`);
        lines.push(``);
        lines.push(`fff override: ${status.fffEnabled ? "on" : "off"}`);
        lines.push(``);
        lines.push(`paths:`);
        lines.push(`  config:      ${QS_CONFIG_FILE}`);
        lines.push(`  config dir:  ${QS_CONFIG_DIR}`);
        lines.push(`  data:        ${QS_DATA_DIR}`);
        lines.push(`  cache:       ${QS_CACHE_DIR}`);
        lines.push(`  patches dir: ${QS_CONFIG_DIR}/patches`);
        ctx.ui.notify(lines.join("\n"), "info");
      },
    });

    pi.registerCommand("qs-version", {
      description: "Show qs version",
      handler: async (_args, ctx) => {
        ctx.ui.notify(`qs ${status.version}`, "info");
      },
    });

    pi.registerCommand("qs-paths", {
      description: "Show qs config / data / cache paths",
      handler: async (_args, ctx) => {
        const lines = [
          `config: ${QS_CONFIG_FILE}`,
          `data:   ${QS_DATA_DIR}`,
          `cache:  ${QS_CACHE_DIR}`,
        ].join("\n");
        ctx.ui.notify(lines, "info");
      },
    });

    pi.registerCommand("qs-init", {
      description: "Scaffold a starter ~/.config/qs/config.ts (no-op if it already exists)",
      handler: async (_args, ctx) => {
        if (existsSync(QS_CONFIG_FILE)) {
          ctx.ui.notify(`qs: config already exists at ${QS_CONFIG_FILE}`, "info");
          return;
        }
        try {
          mkdirSync(dirname(QS_CONFIG_FILE), { recursive: true });
          writeFileSync(QS_CONFIG_FILE, STARTER_CONFIG, "utf-8");
          ctx.ui.notify(`qs: wrote starter config to ${QS_CONFIG_FILE}`, "info");
        } catch (err) {
          ctx.ui.notify(`qs-init failed: ${(err as Error).message}`, "error");
        }
      },
    });

    pi.registerCommand("qs-patches", {
      description: "List loaded user patches from ~/.config/qs/patches/",
      handler: async (_args, ctx) => {
        if (status.patchFiles.length === 0 && status.patchErrors.length === 0) {
          ctx.ui.notify(
            `No patches loaded. Drop .ts files into ${QS_CONFIG_DIR}/patches/ to override anything.`,
            "info",
          );
          return;
        }
        const lines: string[] = [];
        for (const f of status.patchFiles) lines.push(`✓ ${f}`);
        for (const e of status.patchErrors) lines.push(`✗ ${e.file}: ${e.error}`);
        ctx.ui.notify(lines.join("\n"), status.patchErrors.length > 0 ? "warning" : "info");
      },
    });
  };
}
