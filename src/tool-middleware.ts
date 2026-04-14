import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import type { ToolMiddleware, ToolResult } from "./config.ts";

export interface ToolPolicy {
  disable: Set<string>;
  middleware: Record<string, ToolMiddleware>;
}

interface ToolDefShape {
  name: string;
  execute: (
    toolCallId: string,
    params: unknown,
    signal: AbortSignal | undefined,
    onUpdate: unknown,
    ctx: unknown,
  ) => Promise<ToolResult>;
  [k: string]: unknown;
}

export function wrapApiWithPolicy(api: ExtensionAPI, policy: ToolPolicy): ExtensionAPI {
  return new Proxy(api, {
    get(target, prop, receiver) {
      if (prop === "registerTool") {
        return (tool: ToolDefShape) => {
          if (policy.disable.has(tool.name)) return;
          const mw = policy.middleware[tool.name];
          if (!mw) {
            (target as unknown as { registerTool: (t: ToolDefShape) => void }).registerTool(tool);
            return;
          }
          const originalExecute = tool.execute.bind(tool);
          const wrapped: ToolDefShape = {
            ...tool,
            execute: async (toolCallId, params, signal, onUpdate, ctx) => {
              return mw(
                { toolName: tool.name, toolCallId, params },
                () => originalExecute(toolCallId, params, signal, onUpdate, ctx),
              );
            },
          };
          (target as unknown as { registerTool: (t: ToolDefShape) => void }).registerTool(wrapped);
        };
      }
      const value = Reflect.get(target, prop, receiver);
      if (typeof value === "function") {
        return value.bind(target);
      }
      return value;
    },
  });
}

export function buildToolPolicy(config: { tools?: { disable?: string[]; middleware?: Record<string, ToolMiddleware> } }): ToolPolicy {
  return {
    disable: new Set(config.tools?.disable ?? []),
    middleware: config.tools?.middleware ?? {},
  };
}
