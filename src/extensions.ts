import type { ExtensionAPI, ExtensionFactory } from "@mariozechner/pi-coding-agent";
import type { QsConfig } from "./config.ts";
import { buildToolPolicy, wrapApiWithPolicy } from "./tool-middleware.ts";
import { UPSTREAM } from "../extensions/_upstream.ts";
import fffOverride from "../extensions/fff.ts";
import footerExtension from "../extensions/footer.ts";

interface ExtensionEntry {
  key: keyof QsConfig["extensions"];
  label: string;
  factory: ExtensionFactory;
}

const REGISTRY: ExtensionEntry[] = [
  { key: "subagents", label: "pi-subagents", factory: UPSTREAM.subagentsMain as ExtensionFactory },
  { key: "subagents", label: "pi-subagents/notify", factory: UPSTREAM.subagentsNotify as ExtensionFactory },
  { key: "webAccess", label: "pi-web-access", factory: UPSTREAM.webAccess as ExtensionFactory },
  { key: "vim", label: "@burneikis/pi-vim", factory: UPSTREAM.vim as ExtensionFactory },
  { key: "rewind", label: "pi-rewind", factory: UPSTREAM.rewind as ExtensionFactory },
  { key: "processes", label: "@aliou/pi-processes", factory: UPSTREAM.processes as ExtensionFactory },
  { key: "btw", label: "pi-btw", factory: UPSTREAM.btw as ExtensionFactory },
  { key: "askUser", label: "pi-ask-user", factory: UPSTREAM.askUser as ExtensionFactory },
  { key: "memory", label: "@samfp/pi-memory", factory: UPSTREAM.memory as ExtensionFactory },
  { key: "free", label: "pi-free/kilo", factory: UPSTREAM.freeKilo as ExtensionFactory },
  { key: "free", label: "pi-free/zen", factory: UPSTREAM.freeZen as ExtensionFactory },
  { key: "free", label: "pi-free/go", factory: UPSTREAM.freeGo as ExtensionFactory },
  { key: "free", label: "pi-free/openrouter", factory: UPSTREAM.freeOpenrouter as ExtensionFactory },
  { key: "free", label: "pi-free/nvidia", factory: UPSTREAM.freeNvidia as ExtensionFactory },
  { key: "free", label: "pi-free/cline", factory: UPSTREAM.freeCline as ExtensionFactory },
  { key: "free", label: "pi-free/fireworks", factory: UPSTREAM.freeFireworks as ExtensionFactory },
  { key: "free", label: "pi-free/mistral", factory: UPSTREAM.freeMistral as ExtensionFactory },
  { key: "free", label: "pi-free/ollama", factory: UPSTREAM.freeOllama as ExtensionFactory },
  { key: "free", label: "pi-free/qwen", factory: UPSTREAM.freeQwen as ExtensionFactory },
  { key: "free", label: "pi-free/modal", factory: UPSTREAM.freeModal as ExtensionFactory },
  { key: "collapseTools", label: "pi-collapse-tools", factory: UPSTREAM.collapseTools as ExtensionFactory },
];

export interface BuildExtensionsResult {
  factories: ExtensionFactory[];
  loadedLabels: string[];
  errors: Array<{ label: string; error: string }>;
}

export async function buildExtensionFactories(config: QsConfig): Promise<BuildExtensionsResult> {
  const factories: ExtensionFactory[] = [];
  const loadedLabels: string[] = [];
  const errors: Array<{ label: string; error: string }> = [];
  const policy = buildToolPolicy(config);

  for (const entry of REGISTRY) {
    if (!config.extensions[entry.key]) continue;
    try {
      const customize = config.customize?.[entry.key];
      const wrapped: ExtensionFactory = async (api: ExtensionAPI) => {
        const wrappedApi = wrapApiWithPolicy(api, policy);
        await entry.factory(wrappedApi);
        if (typeof customize === "function") {
          await customize(wrappedApi);
        }
      };
      factories.push(wrapped);
      loadedLabels.push(entry.label);
    } catch (err) {
      errors.push({ label: entry.label, error: (err as Error).message });
    }
  }

  if (config.fff.enabled) {
    factories.push(fffOverride as ExtensionFactory);
    loadedLabels.push("qs:fff");
  }

  if (config.extensions.footer) {
    factories.push(footerExtension as ExtensionFactory);
    loadedLabels.push("qs:footer");
  }

  return { factories, loadedLabels, errors };
}
