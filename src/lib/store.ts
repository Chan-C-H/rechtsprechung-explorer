// Small key-value store for everything that must survive server restarts:
// AI summaries, translations, monthly budgets and rate-limit counters.
//
// Backends:
//   • Upstash Redis via its REST API — set UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
//     (or KV_REST_API_URL + KV_REST_API_TOKEN, which Vercel's Upstash integration creates). Free tier, no card.
//   • Files in CACHE_DIR/store — default locally. On Vercel this lives in /tmp and is lost on restarts,
//     which is why the online site should use Upstash.
//
// Values are JSON. All functions swallow storage errors (the app keeps working, just without caching).
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { config } from "./config";

/* eslint-disable @typescript-eslint/no-explicit-any */

const REST_URL = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "").replace(/\/+$/, "");
const REST_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
const PREFIX = "rx:"; // namespace, in case the database is shared

export const storeBackend: "upstash" | "files" = REST_URL && REST_TOKEN ? "upstash" : "files";

/* ------------------------------------------------------------------------ */
/* Upstash REST                                                              */
/* ------------------------------------------------------------------------ */

async function upstash(commands: (string | number)[][]): Promise<any[]> {
  const res = await fetch(`${REST_URL}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${REST_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Upstash HTTP ${res.status}: ${(await res.text().catch(() => "")).slice(0, 120)}`);
  const data = (await res.json()) as { result?: any; error?: string }[];
  return data.map((d) => {
    if (d.error) throw new Error(`Upstash: ${d.error}`);
    return d.result;
  });
}

/* ------------------------------------------------------------------------ */
/* File backend                                                              */
/* ------------------------------------------------------------------------ */

const fileOf = (key: string) =>
  path.resolve(process.cwd(), config.cacheDir, "store", `${createHash("sha1").update(key).digest("hex")}.json`);

interface FileEntry {
  v: any;
  exp: number | null; // epoch ms
}

async function fileGet(key: string): Promise<any | null> {
  try {
    const e = JSON.parse(await fs.readFile(fileOf(key), "utf8")) as FileEntry;
    if (e.exp && e.exp < Date.now()) return null;
    return e.v;
  } catch {
    return null;
  }
}

async function fileSet(key: string, v: any, ttlSec?: number) {
  const f = fileOf(key);
  await fs.mkdir(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify({ v, exp: ttlSec ? Date.now() + ttlSec * 1000 : null } satisfies FileEntry));
  await fs.rename(tmp, f);
}

/* ------------------------------------------------------------------------ */
/* Public API                                                                */
/* ------------------------------------------------------------------------ */

export async function storeGet<T>(key: string): Promise<T | null> {
  return (await storeMGet<T>([key]))[0];
}

export async function storeMGet<T>(keys: string[]): Promise<(T | null)[]> {
  if (keys.length === 0) return [];
  try {
    if (storeBackend === "upstash") {
      const [res] = await upstash([["MGET", ...keys.map((k) => PREFIX + k)]]);
      return (res as (string | null)[]).map((s) => (s == null ? null : (JSON.parse(s) as T)));
    }
    return (await Promise.all(keys.map(fileGet))) as (T | null)[];
  } catch (e) {
    console.warn("[store] read failed:", (e as Error).message);
    return keys.map(() => null);
  }
}

export async function storeSet(key: string, value: unknown, ttlSec?: number): Promise<void> {
  await storeMSet([[key, value]], ttlSec);
}

export async function storeMSet(entries: [string, unknown][], ttlSec?: number): Promise<void> {
  if (entries.length === 0) return;
  try {
    if (storeBackend === "upstash") {
      await upstash(
        entries.map(([k, v]) => (ttlSec ? ["SET", PREFIX + k, JSON.stringify(v), "EX", ttlSec] : ["SET", PREFIX + k, JSON.stringify(v)])),
      );
      return;
    }
    await Promise.all(entries.map(([k, v]) => fileSet(k, v, ttlSec)));
  } catch (e) {
    console.warn("[store] write failed:", (e as Error).message);
  }
}

/** Atomic counter (Upstash) / best-effort counter (files). Returns the new value, or null if storage failed. */
export async function storeIncr(key: string, by: number, ttlSec: number): Promise<number | null> {
  try {
    if (storeBackend === "upstash") {
      // Create the counter with its expiry first (only if missing), then increment.
      const [, n] = await upstash([
        ["SET", PREFIX + key, "0", "EX", ttlSec, "NX"],
        ["INCRBY", PREFIX + key, Math.round(by)],
      ]);
      return Number(n);
    }
    const cur = Number((await fileGet(key)) ?? 0) + Math.round(by);
    await fileSet(key, cur, ttlSec);
    return cur;
  } catch (e) {
    console.warn("[store] counter failed:", (e as Error).message);
    return null;
  }
}

export const sha1 = (s: string) => createHash("sha1").update(s).digest("hex");

/* ------------------------------------------------------------------------ */
/* Helpers used across the app (names kept stable for callers)               */
/* ------------------------------------------------------------------------ */

export const kvGet = storeGet;
export const kvMGet = storeMGet;
export const kvSet = storeSet;
export const kvMSet = storeMSet;
export const kvBackend = () => storeBackend;

const monthTag = () => new Date().toISOString().slice(0, 7); // YYYY-MM
const BUDGET_TTL = 40 * 24 * 3600;

/** Usage counter for a budget this month (characters for translators, summaries per day for `ai-YYYY-MM-DD`). */
export async function budgetUsed(name: string): Promise<number> {
  return Number((await storeGet<number>(`budget:${name}:${monthTag()}`)) ?? 0);
}

export async function budgetAdd(name: string, amount: number): Promise<void> {
  if (amount) await storeIncr(`budget:${name}:${monthTag()}`, amount, BUDGET_TTL);
}

/** Client IP as seen by the hosting proxy (Vercel sets x-forwarded-for / x-real-ip). */
export function clientIp(headers: Headers): string {
  return (headers.get("x-forwarded-for")?.split(",")[0] || headers.get("x-real-ip") || "local").trim();
}

/**
 * Fixed-window rate limit per visitor and kind of work. Returns false when `limit` is exceeded.
 * A limit of 0 means unlimited. If storage is unavailable, requests are allowed.
 */
export async function allowRequest(ip: string, kind: string, limit: number, windowSec: number): Promise<boolean> {
  if (!limit) return true;
  const win = Math.floor(Date.now() / 1000 / windowSec);
  const n = await storeIncr(`rl:${kind}:${win}:${ip}`, 1, windowSec + 60);
  return n === null || n <= limit;
}
