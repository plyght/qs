import type { QsConfig } from "./src/config.ts";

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
  customize: {
    fff: (api) => {
    },
  },
};

export default config;
