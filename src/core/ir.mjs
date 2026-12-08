/**
 * Canonical SkyShow Intermediate Representation (IR) Normalizer.
 * Fuses parsed manuscript + user preferences into one authoritative IR.
 */
import crypto from 'node:crypto';
import { resolveEffectiveStyle } from './config.mjs';
import { readLedger } from './ledger.mjs';

export function slugify(str) {
  const ascii = String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!ascii) return 'skyshow-page';
  // Keep readable slug + short hash for non-ASCII stability
  const hasCjk = /[\u4e00-\u9fa5]/.test(ascii);
  if (hasCjk) {
    const h = crypto.createHash('sha1').update(ascii).digest('hex').slice(0, 6);
    const latin = ascii.replace(/[\u4e00-\u9fa5]+/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
    return latin ? `${latin.slice(0, 24)}-${h}` : `work-${h}`;
  }
  return ascii.slice(0, 48);
}

export function normalizeIR(parsed, options = {}) {
  const fm = parsed.frontmatter || {};
  const blocks = (parsed.blocks || []).map((b, idx) => ({
    ...b,
    _idx: idx,
    id: b.id || `${b.type}_${idx + 1}`,
  }));

  const recentLedger = options.disableLedger ? [] : (options.recentLedger || readLedger(8));
  const resolved = resolveEffectiveStyle(fm, blocks, options.config || null, recentLedger);
  const title = fm.title || 'SkyShow 交互作品';
  const workId = options.workId || fm.id || slugify(title);

  // Collect all interactive ask IDs (from :::ask and nested :::plan)
  const askIds = [];
  const walkPlan = (claims = []) => {
    for (const c of claims) {
      for (const a of c.asks || []) askIds.push(a.id);
      if (c.children?.length) walkPlan(c.children);
    }
  };
  for (const b of blocks) {
    if (b.type === 'ask') askIds.push(b.id);
    if (b.type === 'plan') walkPlan(b.claims);
  }

  return {
    irVersion: '0.1',
    id: workId,
    meta: {
      title,
      subtitle: fm.subtitle || '',
      author: fm.author || '',
      tags: Array.isArray(fm.tags) ? fm.tags : [],
      createdAt: fm.date || new Date().toISOString().slice(0, 10),
    },
    style: resolved,
    bridgeUrl: options.bridgeUrl || '',
    askCount: askIds.length,
    parseWarnings: Array.isArray(parsed.parseWarnings) ? parsed.parseWarnings : [],
    blocks,
  };
}
