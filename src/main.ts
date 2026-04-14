import {
  AuthStorage,
  bashTool,
  createAgentSessionFromServices,
  createAgentSessionRuntime,
  createAgentSessionServices,
  editTool,
  InteractiveMode,
  SessionManager,
  writeTool,
} from "@mariozechner/pi-coding-agent";
import { loadConfig } from "./config.ts";
import { buildExtensionFactories } from "./extensions.ts";
import { ensureDirs, QS_AGENT_DIR, QS_AUTH_FILE, QS_SESSIONS_DIR } from "./paths.ts";
import { loadPatches } from "./patches.ts";
import { createQsBuiltin } from "./qs-builtin.ts";

const QS_VERSION = "0.1.0";

async function main(): Promise<void> {
  ensureDirs();

  const config = await loadConfig();
  const cwd = process.cwd();

  const authStorage = AuthStorage.create(QS_AUTH_FILE);
  const sessionManager = SessionManager.create(QS_SESSIONS_DIR);

  const { factories: extensionFactories, loadedLabels, errors } = await buildExtensionFactories(config);
  for (const err of errors) {
    console.error(`qs: extension "${err.label}" failed to load: ${err.error}`);
  }

  const patches = await loadPatches();
  for (const err of patches.errors) {
    console.error(`qs: patch "${err.file}" failed to load: ${err.error}`);
  }

  const builtin = createQsBuiltin({
    version: QS_VERSION,
    loadedExtensions: loadedLabels,
    extensionErrors: errors,
    patchFiles: patches.files,
    patchErrors: patches.errors,
    fffEnabled: config.fff.enabled,
  });

  const factories = [...extensionFactories, builtin, ...patches.factories];

  const tools = [bashTool, editTool, writeTool];

  const createRuntime = async ({
    cwd: runtimeCwd,
    agentDir,
    sessionManager: runtimeSessionManager,
    sessionStartEvent,
  }: {
    cwd: string;
    agentDir: string;
    sessionManager: SessionManager;
    sessionStartEvent?: unknown;
  }) => {
    const services = await createAgentSessionServices({
      cwd: runtimeCwd,
      agentDir,
      authStorage,
      resourceLoaderOptions: {
        noExtensions: true,
        extensionFactories: factories,
        appendSystemPrompt: config.systemPromptAppend,
      },
    });

    const created = await createAgentSessionFromServices({
      services,
      sessionManager: runtimeSessionManager,
      sessionStartEvent: sessionStartEvent as never,
      tools,
    });

    return { ...created, services, diagnostics: [] };
  };

  const runtime = await createAgentSessionRuntime(createRuntime as never, {
    cwd,
    agentDir: QS_AGENT_DIR,
    sessionManager,
  });

  const interactiveMode = new InteractiveMode(runtime, {});
  await interactiveMode.run();
}

main().catch((err: unknown) => {
  console.error("qs: fatal error:", err);
  process.exit(1);
});
