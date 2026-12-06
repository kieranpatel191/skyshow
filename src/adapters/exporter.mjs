/**
 * Multi-Format Exporter (ACL Adapter).
 * Supports single-file HTML, structured Markdown executive summary,
 * 2x crisp PNG Share Card (via native Chrome CDP), and 16:9 Slide Deck PNG frames.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { withHeadlessChrome } from './browser-audit.mjs';

export function exportMarkdownSummary(ir) {
  const lines = [`# ${ir.meta.title}`, ''];
  if (ir.meta.subtitle) lines.push(`> ${ir.meta.subtitle}`, '');
  for (const b of ir.blocks || []) {
    if (b.type === 'verdict') {
      lines.push(`**核心结论**：${b.lead}`);
      if (b.highlight) lines.push(`- 焦点：${b.highlight}`);
      for (const t of b.takeaways || []) lines.push(`- ${t}`);
      lines.push('');
    } else if (b.type === 'metrics') {
      for (const m of b.items || []) lines.push(`- **${m.label}**：${m.value}${m.note ? `（${m.note}）` : ''}`);
      lines.push('');
    } else if (b.type === 'topology') {
      lines.push(`## ${b.title || '架构拓扑'} (${b.kind})`);
      for (const e of b.edges || []) lines.push(`- ${e.from} —[${e.verb || '连接'}]→ ${e.to}`);
      lines.push('');
    } else if (b.type === 'plan') {
      lines.push(`## ${b.title || '方案树'}`);
      const walk = (claims, depth = 0) => {
        for (const c of claims || []) {
          lines.push(`${'  '.repeat(depth)}- [${c.level}] ${c.text}`);
          walk(c.children, depth + 1);
        }
      };
      walk(b.claims);
      lines.push('');
    } else if (b.type === 'sandbox') {
      lines.push(`## ${b.title || '因果沙盒'}`);
      if (b.question) lines.push(`问题：${b.question}`);
      for (const ch of b.chapters || []) lines.push(`- ${ch.title}：${ch.note || ''}`);
      lines.push('');
    }
  }
  return lines.join('\n');
}

export async function exportPng(htmlPath, outPngPath, options = {}) {
  const url = pathToFileURL(path.resolve(htmlPath)).href;
  return withHeadlessChrome(async ({ navigate, setViewport, screenshot }) => {
    await setViewport(options.width || 1440, options.height || 900, options.scale || 2);
    await navigate(url);
    const saved = await screenshot(path.resolve(outPngPath), Boolean(options.fullPage));
    return { ok: true, outputPath: saved };
  });
}

export async function exportDeckFrames(htmlPath, outDir) {
  const url = pathToFileURL(path.resolve(htmlPath)).href;
  fs.mkdirSync(outDir, { recursive: true });
  return withHeadlessChrome(async ({ evalJs, navigate, setViewport, screenshot }) => {
    await setViewport(1280, 720, 2);
    await navigate(url);
    const total = await evalJs(`(() => {
      document.querySelector('[data-view-btn="deck"]')?.click();
      return document.querySelectorAll('.sky-slide').length;
    })()`);
    const frames = [];
    for (let i = 0; i < total; i++) {
      await new Promise((r) => setTimeout(r, 150));
      const fpath = path.join(outDir, `slide-${String(i + 1).padStart(2, '0')}.png`);
      await screenshot(fpath, false);
      frames.push(fpath);
      if (i < total - 1) {
        await evalJs(`document.querySelector('[data-deck-next]')?.click()`);
      }
    }
    return { ok: true, count: frames.length, frames };
  });
}
