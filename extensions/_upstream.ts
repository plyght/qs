// @ts-nocheck
import subagentsMain from "pi-subagents/index.ts";
import subagentsNotify from "pi-subagents/notify.ts";
import webAccess from "pi-web-access/index.ts";
import vim from "@burneikis/pi-vim/index.ts";
import rewind from "pi-rewind/src/index.ts";
import processes from "@aliou/pi-processes/src/index.ts";
import btw from "pi-btw/extensions/btw.ts";
import askUser from "pi-ask-user/index.ts";
import memory from "@samfp/pi-memory/src/index.ts";
import freeKilo from "pi-free/providers/kilo.ts";
import freeZen from "pi-free/providers/zen.ts";
import freeGo from "pi-free/providers/go.ts";
import freeOpenrouter from "pi-free/providers/openrouter.ts";
import freeNvidia from "pi-free/providers/nvidia.ts";
import freeCline from "pi-free/providers/cline.ts";
import freeFireworks from "pi-free/providers/fireworks.ts";
import freeMistral from "pi-free/providers/mistral.ts";
import freeOllama from "pi-free/providers/ollama.ts";
import freeQwen from "pi-free/providers/qwen.ts";
import freeModal from "pi-free/providers/modal.ts";
import collapseTools from "pi-collapse-tools/collapse-tools.ts";

export const UPSTREAM = {
  subagentsMain,
  subagentsNotify,
  webAccess,
  vim,
  rewind,
  processes,
  btw,
  askUser,
  memory,
  freeKilo,
  freeZen,
  freeGo,
  freeOpenrouter,
  freeNvidia,
  freeCline,
  freeFireworks,
  freeMistral,
  freeOllama,
  freeQwen,
  freeModal,
  collapseTools,
};
