import { bashTool, editTool, writeTool } from "@mariozechner/pi-coding-agent";
import type { QsConfig } from "./config.ts";

export function selectBuiltinTools(_config: QsConfig) {
  return [bashTool, editTool, writeTool];
}
