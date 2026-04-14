import { existsSync, mkdirSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { FileFinder } from "@ff-labs/fff-node";
import type { FileItem, Score, SearchResult } from "@ff-labs/fff-node";
import { Type } from "@sinclair/typebox";
import { QS_CACHE_DIR } from "../src/paths.ts";

interface CachedFinder {
  finder: FileFinder;
  ready: Promise<void>;
}

const finderCache = new Map<string, CachedFinder>();

function fffDbDir(): string {
  const dir = join(QS_CACHE_DIR, "fff");
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return dir;
}

function resolveRoot(input: string | undefined, cwd: string): string {
  const r = input && input.length > 0 ? (isAbsolute(input) ? input : resolve(cwd, input)) : cwd;
  return resolve(r);
}

async function getFinder(root: string): Promise<FileFinder> {
  const cached = finderCache.get(root);
  if (cached) {
    await cached.ready;
    return cached.finder;
  }
  const created = FileFinder.create({
    basePath: root,
    frecencyDbPath: join(fffDbDir(), `${encodeURIComponent(root)}.frecency.db`),
    historyDbPath: join(fffDbDir(), `${encodeURIComponent(root)}.history.db`),
    warmupMmapCache: true,
    aiMode: true,
  });
  if (!created.ok) {
    throw new Error(`fff: failed to create finder for ${root}: ${created.error}`);
  }
  const finder = created.value;
  const ready = (async () => {
    const scanned = await finder.waitForScan(15000);
    if (!scanned.ok) {
      throw new Error(`fff: scan failed for ${root}: ${scanned.error}`);
    }
  })();
  finderCache.set(root, { finder, ready });
  await ready;
  return finder;
}

function formatHits(result: SearchResult, limit: number): string {
  const items: FileItem[] = result.items.slice(0, limit);
  const scores: Score[] = result.scores.slice(0, limit);
  const lines = items.map((item, i) => {
    const score = scores[i]?.total ?? 0;
    return `${item.relativePath}\t${score.toFixed(2)}\t${item.gitStatus}\t${item.size}b`;
  });
  return [
    `matched=${result.totalMatched} indexed=${result.totalFiles} returned=${items.length}`,
    ...lines,
  ].join("\n");
}

async function spawnFd(args: string[]): Promise<{ stdout: string; stderr: string; code: number }> {
  const proc = Bun.spawn({ cmd: ["fd", ...args], stdout: "pipe", stderr: "pipe" });
  const [stdout, stderr] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
  ]);
  const code = await proc.exited;
  return { stdout, stderr, code };
}

export default function (pi: ExtensionAPI): void {
  pi.registerTool({
    name: "find_files",
    label: "find_files",
    description:
      "Ranked fuzzy file search via fff (Rust). Fast, frecency-aware, respects .gitignore by design. Use this for normal repo navigation. For ignored/hidden files, use find_files_all.",
    parameters: Type.Object({
      query: Type.String({ description: "Fuzzy search query, supports `foo bar`, `src/`, `file.ts:42` syntax" }),
      root: Type.Optional(Type.String({ description: "Absolute or cwd-relative root to search. Defaults to cwd." })),
      limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 10000, default: 100 })),
    }),
    execute: async (_id, params) => {
      const cwd = process.cwd();
      const root = resolveRoot(params.root, cwd);
      const limit = params.limit ?? 100;
      const finder = await getFinder(root);
      const search = finder.fileSearch(params.query, { pageSize: Math.max(limit, 100), pageIndex: 0 });
      if (!search.ok) {
        throw new Error(`fff: ${search.error}`);
      }
      const text = formatHits(search.value, limit);
      return {
        content: [{ type: "text" as const, text }],
        details: { root, total: search.value.totalMatched, indexed: search.value.totalFiles },
      };
    },
  });

  pi.registerTool({
    name: "find_files_all",
    label: "find_files_all",
    description:
      "Find files anywhere under a root, IGNORING .gitignore and including hidden files. Backed by fd. Use when you need files inside node_modules, dist, .git, etc.",
    parameters: Type.Object({
      pattern: Type.String({ description: "fd pattern (regex by default, e.g. '\\.tsx?$')" }),
      root: Type.Optional(Type.String({ description: "Absolute or cwd-relative root. Defaults to cwd." })),
      limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 100000, default: 1000 })),
      followSymlinks: Type.Optional(Type.Boolean({ default: false })),
    }),
    execute: async (_id, params) => {
      const cwd = process.cwd();
      const root = resolveRoot(params.root, cwd);
      const limit = params.limit ?? 1000;
      const args = ["--no-ignore", "--hidden", "--color=never", "--type=f"];
      if (params.followSymlinks) args.push("--follow");
      args.push(params.pattern, root);
      const { stdout, stderr, code } = await spawnFd(args);
      if (code !== 0 && code !== 1) {
        throw new Error(`fd exited ${code}: ${stderr.trim()}`);
      }
      const lines = stdout.split("\n").filter((l) => l.length > 0).slice(0, limit);
      const text = `matched=${lines.length} root=${root}\n${lines.join("\n")}`;
      return {
        content: [{ type: "text" as const, text }],
        details: { root, count: lines.length },
      };
    },
  });

  pi.registerTool({
    name: "fff_grep",
    label: "fff_grep",
    description:
      "Content search across indexed files via fff (Rust, SIMD). Modes: plain, regex, fuzzy. Respects .gitignore. Returns ranked matches with line numbers.",
    parameters: Type.Object({
      query: Type.String(),
      root: Type.Optional(Type.String()),
      mode: Type.Optional(Type.Union([Type.Literal("plain"), Type.Literal("regex"), Type.Literal("fuzzy")], { default: "plain" })),
      limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 5000, default: 200 })),
    }),
    execute: async (_id, params) => {
      const cwd = process.cwd();
      const root = resolveRoot(params.root, cwd);
      const limit = params.limit ?? 200;
      const finder = await getFinder(root);
      const grep = finder.grep(params.query, { mode: params.mode ?? "plain", maxMatchesPerFile: 50 });
      if (!grep.ok) {
        throw new Error(`fff grep: ${grep.error}`);
      }
      const matches = grep.value.items.slice(0, limit);
      const lines = matches.map((m) => `${m.relativePath}:${m.lineNumber}:${m.col}: ${m.lineContent}`);
      const text = [
        `matched=${grep.value.totalMatched} files_searched=${grep.value.totalFilesSearched} indexed=${grep.value.totalFiles}`,
        ...lines,
      ].join("\n");
      return {
        content: [{ type: "text" as const, text }],
        details: { root, total: grep.value.totalMatched },
      };
    },
  });

  pi.registerTool({
    name: "fff_reindex",
    label: "fff_reindex",
    description: "Force a rescan of an fff index. Use after large filesystem changes.",
    parameters: Type.Object({
      root: Type.Optional(Type.String()),
    }),
    execute: async (_id, params) => {
      const cwd = process.cwd();
      const root = resolveRoot(params.root, cwd);
      const finder = await getFinder(root);
      const r = finder.reindex(root);
      if (!r.ok) throw new Error(`fff reindex: ${r.error}`);
      const scanned = await finder.waitForScan(15000);
      if (!scanned.ok) throw new Error(`fff reindex scan: ${scanned.error}`);
      return {
        content: [{ type: "text" as const, text: `reindexed ${root}` }],
        details: { root },
      };
    },
  });

  pi.registerTool({
    name: "fff_health",
    label: "fff_health",
    description: "fff finder health/status for the current root.",
    parameters: Type.Object({
      root: Type.Optional(Type.String()),
    }),
    execute: async (_id, params) => {
      const cwd = process.cwd();
      const root = resolveRoot(params.root, cwd);
      const finder = await getFinder(root);
      const health = finder.healthCheck(root);
      if (!health.ok) throw new Error(`fff health: ${health.error}`);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(health.value, null, 2) }],
        details: health.value,
      };
    },
  });
}
