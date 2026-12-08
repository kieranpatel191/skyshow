/**
 * SkyShow Visual Ledger (~/.skyshow/ledger.jsonl).
 * Inspired by huashu-design's anti-repetition ledger:
 * tracks recent deliveries so auto-selected registers stay fresh across different projects
 * without ever burdening the user or violating explicit user pins.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ensureHomeDir, safeRenameSync } from './config.mjs';

const LEDGER_LIMIT = 100;
const TOPIC_ROTATION = {
  explainer: ['editorial', 'swiss', 'daylight'],
  topology: ['swiss', 'rams', 'editorial'],
  plan: ['editorial', 'daylight', 'swiss'],
  sandbox: ['editorial', 'rams', 'swiss'],
  deck: ['rams', 'swiss', 'editorial'],
};

export function getLedgerPath() {
  return path.join(ensureHomeDir(), 'ledger.jsonl');
}

export function readLedger(limit = 20) {
  const file = getLedgerPath();
  if (!fs.existsSync(file)) return [];
  try {
    const lines = fs
      .readFileSync(file, 'utf8')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed = [];
    for (const line of lines) {
      try {
        parsed.push(JSON.parse(line));
      } catch {}
    }
    return parsed.slice(-limit).reverse();
  } catch {
    return [];
  }
}

export function recordLedgerEntry(entry) {
  const file = getLedgerPath();
  const existing = readLedger(LEDGER_LIMIT - 1).reverse();
  const record = {
    id: entry.id || 'work',
    title: entry.title || '',
    mode: entry.mode || 'explainer',
    register: entry.register || 'editorial',
    layout: entry.layout || 'monograph',
    theme: entry.theme || 'light',
    blockTypes: Array.isArray(entry.blockTypes) ? entry.blockTypes : [],
    recordedAt: new Date().toISOString(),
  };
  const next = [...existing.filter((x) => x.id !== record.id), record].slice(-LEDGER_LIMIT);
  const tmp = `${file}.tmp.${process.pid}.${Date.now().toString(36)}`;
  fs.writeFileSync(tmp, next.map((x) => JSON.stringify(x)).join('\n') + '\n', 'utf8');
  safeRenameSync(tmp, file);
  return record;
}

/**
 * Pick a fresh register when in auto mode if the last 2 works collided on the same visual family.
 */
export function pickFreshRegister(preferredRegister, mode, recentEntries = null) {
  const recent = recentEntries || readLedger(8);
  if (recent.length < 2) {
    return { register: preferredRegister, rotated: false, reason: '' };
  }
  const lastTwo = recent.slice(0, 2);
  const allSame = lastTwo.every((r) => r.register === preferredRegister);
  if (!allSame) {
    return { register: preferredRegister, rotated: false, reason: '' };
  }
  const pool = TOPIC_ROTATION[mode] || ['editorial', 'swiss', 'rams', 'daylight'];
  const alt = pool.find((r) => r !== preferredRegister) || preferredRegister;
  return {
    register: alt,
    rotated: alt !== preferredRegister,
    reason: `外观账本防撞脸：近两次均为 ${preferredRegister}，自动轮换为 ${alt}`,
  };
}
