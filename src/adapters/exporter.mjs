/**
 * Multi-Format Exporter (ACL Adapter).
 * Supports single-file HTML, structured Markdown executive summary,
 * 2x crisp PNG Share Card (via native Chrome CDP), and 16:9 Slide Deck PNG frames.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { withHeadlessChrome } from './browser-audit.mjs';
import { exportEditablePptx } from './pptx-writer.mjs';

export { exportEditablePptx };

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
    } else if (b.type === 'kv') {
      if (b.title) lines.push(`## ${b.title}`);
      for (const it of b.items || []) lines.push(`- **${it.key}**：${it.value}${it.note ? `（${it.note}）` : ''}`);
      lines.push('');
    } else if (b.type === 'callout') {
      lines.push(`> **${b.title || '说明'}**：${b.markdown || ''}`, '');
    } else if (b.type === 'tree') {
      lines.push(`## ${b.title || '目录结构'}`);
      for (const it of b.items || []) lines.push(`${'  '.repeat(it.depth || 0)}- \`${it.name}\`${it.note ? ` — ${it.note}` : ''}`);
      lines.push('');
    } else if (b.type === 'chart') {
      lines.push(`## ${b.title || '数据图'} (${b.kind})`);
      for (const bar of b.bars || []) lines.push(`- ${bar.label}：${bar.display || bar.value}${bar.unit || ''}${bar.note ? `（${bar.note}）` : ''}`);
      for (const s of b.series || []) lines.push(`- ${s.label}：${(s.points || []).length} 个采样点`);
      lines.push('');
    } else if (b.type === 'cases') {
      lines.push(`## ${b.title || '场景对照'}`);
      for (const c of b.items || []) lines.push(`- **${c.title}**${c.metric ? ` [${c.metric}]` : ''}：${c.symptom || ''}${c.action ? ` → ${c.action}` : ''}`);
      lines.push('');
    } else if (b.type === 'compare') {
      lines.push(`## ${b.title || '横向对比'}`);
      if (b.columns?.length) {
        lines.push(`| ${b.columns.join(' | ')} |`, `| ${b.columns.map(() => '---').join(' | ')} |`);
        for (const r of b.rows || []) lines.push(`| ${r.join(' | ')} |`);
      }
      lines.push('');
    } else if (b.type === 'steps') {
      lines.push(`## ${b.title || '步骤'}`);
      (b.items || []).forEach((it, idx) => lines.push(`${idx + 1}. **${it.title}**${it.detail ? ` — ${it.detail}` : ''}`));
      lines.push('');
    } else if (b.type === 'mockup') {
      lines.push(`## ${b.title || '交互原型'}`);
      for (const st of b.states || []) lines.push(`- ${st.tab}：${st.headline || st.body || ''}`);
      lines.push('');
    } else if (b.type === 'scene3d') {
      lines.push(`## ${b.title || '3D 剖面'} (${b.preset})`);
      for (const l of b.layers || []) lines.push(`- ${l.label || l.name}${l.detail ? `：${l.detail}` : ''}`);
      lines.push('');
    } else if (b.type === 'ask') {
      lines.push(`## ${b.title || '待拍板问题'}`);
      for (const opt of b.options || []) lines.push(`- [ ] ${opt}`);
      lines.push('');
    } else if (b.type === 'code') {
      lines.push(`## ${b.title || '代码片段'}${b.ref ? ` (\`${b.ref}\`)` : ''}`, `\`\`\`${b.lang || ''}`, b.content || '', '```', '');
    } else if (b.type === 'prose' && b.markdown) {
      lines.push(b.markdown, '');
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

export async function exportPdf(htmlPath, outPdfPath, options = {}) {
  const url = pathToFileURL(path.resolve(htmlPath)).href;
  const isDeck = options.mode === 'deck';
  return withHeadlessChrome(async ({ send, evalJs, navigate, setViewport }) => {
    await setViewport(isDeck ? 1280 : 1200, isDeck ? 720 : 900, 2);
    await navigate(url);
    if (isDeck) {
      await evalJs(`(() => {
        document.body.dataset.view = 'read';
        document.body.dataset.printDeck = 'true';
      })()`);
      await new Promise((r) => setTimeout(r, 120));
    }
    const { data } = await send('Page.printToPDF', {
      printBackground: true,
      landscape: isDeck,
      paperWidth: isDeck ? 11 : 8.27,
      paperHeight: isDeck ? 6.1875 : 11.69,
      marginTop: isDeck ? 0 : 0.4,
      marginBottom: isDeck ? 0 : 0.4,
      marginLeft: isDeck ? 0 : 0.4,
      marginRight: isDeck ? 0 : 0.4,
    });
    const abs = path.resolve(outPdfPath);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, Buffer.from(data, 'base64'));
    return { ok: true, mode: isDeck ? 'deck' : 'read', outputPath: abs, bytes: Buffer.byteLength(data, 'base64') };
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
