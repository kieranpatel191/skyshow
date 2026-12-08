/**
 * Base HTML helpers + Conclusion-first, Metrics, Prose (with offline base64 image inlining),
 * Compare, Steps, Code, Ask renderers.
 */
import fs from 'node:fs';
import path from 'node:path';

const MIME_BY_EXT = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};

export function resolveOfflineImageSrc(rawSrc, baseDir = '') {
  const src = String(rawSrc || '').trim();
  if (!src) return { src: '', inlined: false, missing: false };
  if (/^(https?:\/\/|data:image\/)/i.test(src)) {
    return { src, inlined: src.startsWith('data:'), missing: false };
  }
  const abs = baseDir ? path.resolve(baseDir, src) : path.resolve(src);
  const ext = path.extname(abs).toLowerCase();
  const mime = MIME_BY_EXT[ext];
  if (!mime || !fs.existsSync(abs)) {
    return { src, inlined: false, missing: true };
  }
  try {
    const b64 = fs.readFileSync(abs).toString('base64');
    return { src: `data:${mime};base64,${b64}`, inlined: true, missing: false };
  } catch {
    return { src, inlined: false, missing: true };
  }
}

export function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderInlineMd(str) {
  let out = escHtml(str);
  // Safe links (http/https only)
  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  out = out.replace(/`([^`]+)`/g, '<code class="sky-inline-code">$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return out;
}

export function renderMarkdownProse(md, baseDir = '') {
  const lines = String(md || '').split('\n');
  const html = [];
  let listType = null;

  const closeList = () => {
    if (listType) {
      html.push(`</${listType}>`);
      listType = null;
    }
  };

  for (const raw of lines) {
    const t = raw.trim();
    if (!t) {
      closeList();
      continue;
    }
    const imgMatch = t.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      closeList();
      const alt = imgMatch[1];
      const resolved = resolveOfflineImageSrc(imgMatch[2], baseDir);
      if (resolved.src && !resolved.missing) {
        html.push(
          `<figure class="sky-figure"><img src="${escHtml(resolved.src)}" alt="${escHtml(alt)}" loading="lazy" />${
            alt ? `<figcaption>${escHtml(alt)}</figcaption>` : ''
          }</figure>`
        );
      } else {
        html.push(`<figure class="sky-figure sky-figure-missing"><figcaption>图片未找到：${escHtml(imgMatch[2])}</figcaption></figure>`);
      }
      continue;
    }
    if (t.startsWith('### ')) {
      closeList();
      html.push(`<h3>${renderInlineMd(t.slice(4))}</h3>`);
    } else if (t.startsWith('## ')) {
      closeList();
      html.push(`<h2>${renderInlineMd(t.slice(3))}</h2>`);
    } else if (t.startsWith('> ')) {
      closeList();
      html.push(`<blockquote>${renderInlineMd(t.slice(2))}</blockquote>`);
    } else if (t.startsWith('- ') || t.startsWith('* ')) {
      if (listType !== 'ul') {
        closeList();
        listType = 'ul';
        html.push('<ul>');
      }
      html.push(`<li>${renderInlineMd(t.slice(2))}</li>`);
    } else if (/^\d+\.\s+/.test(t)) {
      if (listType !== 'ol') {
        closeList();
        listType = 'ol';
        html.push('<ol>');
      }
      html.push(`<li>${renderInlineMd(t.replace(/^\d+\.\s+/, ''))}</li>`);
    } else {
      closeList();
      html.push(`<p>${renderInlineMd(t)}</p>`);
    }
  }
  closeList();
  return `<div class="sky-prose">${html.join('\n')}</div>`;
}

export function renderVerdict(block) {
  const takeaways = (block.takeaways || []).length
    ? `<ul class="sky-takeaways">${block.takeaways.map((t) => `<li>${renderInlineMd(t)}</li>`).join('')}</ul>`
    : '';
  const highlight = block.highlight
    ? `<div class="sky-verdict-highlight">${renderInlineMd(block.highlight)}</div>`
    : '';
  return `<div class="sky-verdict">
    <p class="sky-verdict-lead">${renderInlineMd(block.lead)}</p>
    ${highlight}
    ${takeaways}
  </div>`;
}

export function renderMetrics(block) {
  const items = (block.items || [])
    .map(
      (m) => `<div class="sky-metric" data-tone="${escHtml(m.tone || 'neutral')}">
      <div class="sky-metric-label">${escHtml(m.label)}</div>
      <div class="sky-metric-val">${escHtml(m.value)}</div>
      ${m.note ? `<div class="sky-metric-note">${renderInlineMd(m.note)}</div>` : ''}
    </div>`
    )
    .join('');
  return `<div class="sky-metrics">${items}</div>`;
}

export function renderCompare(block) {
  const head = (block.columns || []).map((c) => `<th>${renderInlineMd(c)}</th>`).join('');
  const body = (block.rows || [])
    .map((r) => `<tr>${r.map((cell) => `<td>${renderInlineMd(cell)}</td>`).join('')}</tr>`)
    .join('');
  return `<div class="sky-sec-head">
      <div>
        <h2 class="sky-sec-title">${escHtml(block.title || '核心对比')}</h2>
        ${block.caption ? `<p class="sky-sec-caption">${renderInlineMd(block.caption)}</p>` : ''}
      </div>
      <button type="button" class="sky-comment-trigger" data-comment-target="${escHtml(block.title || block.id)}">批注</button>
    </div>
    <div class="sky-table-wrap">
      <table class="sky-table">
        <thead><tr>${head}</tr></thead>
        <tbody>${body}</tbody>
      </table>
    </div>`;
}

export function renderSteps(block) {
  const isScrolly = Boolean(block.scrolly);
  const items = (block.items || [])
    .map((it, idx) => {
      const attrs = [];
      if (it.camera) attrs.push(`data-scrolly-camera="${escHtml(JSON.stringify(it.camera))}"`);
      if (it.scenario !== null && it.scenario !== undefined) attrs.push(`data-scrolly-scenario="${escHtml(String(it.scenario))}"`);
      if (it.chapter !== null && it.chapter !== undefined) attrs.push(`data-scrolly-chapter="${escHtml(String(it.chapter))}"`);
      const interactiveAttr = isScrolly ? ' tabindex="0" role="button"' : '';
      return `<div class="sky-step-item${isScrolly ? ' is-scrolly-step' : ''}"${interactiveAttr} ${attrs.join(' ')}>
      <div class="sky-step-idx">${String(idx + 1).padStart(2, '0')}${it.badge ? ` · ${escHtml(it.badge)}` : ''}${it.camera || it.scenario !== null ? ' <span class="sky-step-cam-tag">联动镜头</span>' : ''}</div>
      <div class="sky-step-title">${renderInlineMd(it.title)}</div>
      ${it.detail ? `<div class="sky-step-detail">${renderInlineMd(it.detail)}</div>` : ''}
    </div>`;
    })
    .join('');
  return `<div class="sky-sec-head">
      <div>
        <h2 class="sky-sec-title">${escHtml(block.title || '演进路径')}</h2>
        ${block.caption ? `<p class="sky-sec-caption">${renderInlineMd(block.caption)}</p>` : ''}
      </div>
    </div>
    <div class="sky-steps-list${isScrolly ? ' is-scrolly-list' : ''}"${isScrolly ? ` data-scrolly-steps data-scrolly-target="${escHtml(block.target || '')}"` : ''}>${items}</div>`;
}

function highlightLineRaw(raw, lang = 'text') {
  const isSql = lang === 'sql';
  const re = isSql
    ? /(--[^\n]*)|('(?:\\.|[^'\\])*')|\b(SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|INDEX|PRIMARY|KEY|NOT|NULL|DEFAULT|UNIQUE|REFERENCES|ON|AND|OR|AS|JOIN|TIMESTAMPTZ|TEXT|INTEGER|BIGINT|BOOLEAN|UUID|CHECK|ENUM|STATUS)\b|\b(\d+(?:\.\d+)?)\b/gi
    : /(\/\/[^\n]*|#\s[^\n]*)|('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`)|\b(export|import|from|async|await|function|const|let|var|return|if|else|for|while|try|catch|throw|new|class|interface|type|extends|implements|true|false|null|undefined|void|def|fn|pub|struct|enum|match)\b|\b(\d+(?:\.\d+)?)\b/g;
  let out = '';
  let last = 0;
  let m;
  while ((m = re.exec(raw))) {
    if (m.index > last) out += escHtml(raw.slice(last, m.index));
    if (m[1]) out += `<span class="sky-hl-cmt">${escHtml(m[1])}</span>`;
    else if (m[2]) out += `<span class="sky-hl-str">${escHtml(m[2])}</span>`;
    else if (m[3]) out += `<span class="sky-hl-kw">${escHtml(m[3])}</span>`;
    else if (m[4]) out += `<span class="sky-hl-num">${escHtml(m[4])}</span>`;
    else out += escHtml(m[0]);
    last = re.lastIndex;
  }
  if (last < raw.length) out += escHtml(raw.slice(last));
  return out;
}

export function renderHighlightedCode(codeStr, lang = 'text', ref = '') {
  const lines = String(codeStr || '').replace(/\r\n/g, '\n').split('\n');
  const startMatch = String(ref || '').match(/:(\d+)$/);
  const startLine = startMatch ? Number(startMatch[1]) : 1;
  const rows = lines
    .map((line, i) => {
      let diff = 'ctx';
      let gutter = '';
      let body = line;
      if (/^\+\s/.test(line)) { diff = 'add'; gutter = '+'; body = line.slice(2); }
      else if (/^-\s/.test(line)) { diff = 'del'; gutter = '−'; body = line.slice(2); }
      else if (/^~\s/.test(line)) { diff = 'mod'; gutter = '~'; body = line.slice(2); }
      const ln = startLine + i;
      const targetLabel = ref ? `${ref.replace(/:\d+$/, '')}:${ln}` : `代码第 ${ln} 行`;
      return `<div class="sky-code-line" data-diff="${diff}">
        <span class="sky-code-ln">${ln}</span>
        <span class="sky-code-gut">${gutter}</span>
        <span class="sky-code-src">${highlightLineRaw(body, lang) || ' '}</span>
        <button type="button" class="sky-line-cmt" data-comment-target="${escHtml(targetLabel)}" title="批注这一行">+</button>
      </div>`;
    })
    .join('');
  return `<div class="sky-code-block" data-lang="${escHtml(lang)}">${rows}</div>`;
}

export function renderCode(block) {
  return `<div class="sky-exhibit"${block.ref ? ` data-claim-at="${escHtml(block.ref)}"` : ''}>
    <div class="sky-exhibit-bar">
      <span>${escHtml(block.title || block.lang || '代码片段')}</span>
      ${block.ref ? `<span class="sky-ref-chip">${escHtml(block.ref)}</span>` : `<span>${escHtml(block.lang)}</span>`}
    </div>
    ${renderHighlightedCode(block.content, block.lang || 'text', block.ref || '')}
  </div>`;
}

export function renderKv(block) {
  const rows = (block.items || [])
    .map(
      (it) => `<div class="sky-kv-row" data-tone="${escHtml(it.tone || 'neutral')}">
      <dt class="sky-kv-key">${renderInlineMd(it.key)}</dt>
      <dd class="sky-kv-val"><span>${renderInlineMd(it.value)}</span>${it.note ? `<span class="sky-kv-note">${renderInlineMd(it.note)}</span>` : ''}</dd>
    </div>`
    )
    .join('');
  const head = block.title
    ? `<div class="sky-sec-head sky-sec-head-compact">
        <div>
          <h2 class="sky-sec-title">${escHtml(block.title)}</h2>
          ${block.caption ? `<p class="sky-sec-caption">${renderInlineMd(block.caption)}</p>` : ''}
        </div>
      </div>`
    : '';
  return `${head}<dl class="sky-kv" data-cols="${block.cols === 2 ? '2' : '1'}">${rows}</dl>`;
}

export function renderCallout(block) {
  const tone = block.tone || 'info';
  const icons = { info: '注', warn: '注意', ok: '结论', danger: '警示' };
  return `<aside class="sky-callout" data-tone="${escHtml(tone)}">
    <div class="sky-callout-head">
      <span class="sky-callout-tag">${escHtml(icons[tone] || '说明')}</span>
      ${block.title ? `<strong>${renderInlineMd(block.title)}</strong>` : ''}
    </div>
    <div class="sky-callout-body">${renderMarkdownProse(block.markdown || '')}</div>
  </aside>`;
}

export function renderTree(block) {
  const rows = (block.items || [])
    .map((it) => {
      const pad = Math.min(6, Math.max(0, it.depth || 0)) * 18;
      const icon = it.isDir ? '▸' : '·';
      return `<div class="sky-tree-row${it.isDir ? ' is-dir' : ''}" style="padding-left:${10 + pad}px;" data-tone="${escHtml(it.tone || 'neutral')}">
        <span class="sky-tree-icon" aria-hidden="true">${icon}</span>
        <span class="sky-tree-name">${escHtml(it.name)}</span>
        ${it.badge ? `<span class="sky-tree-badge">${escHtml(it.badge)}</span>` : ''}
        ${it.note ? `<span class="sky-tree-note">${renderInlineMd(it.note)}</span>` : ''}
      </div>`;
    })
    .join('');
  return `<div class="sky-sec-head sky-sec-head-compact">
      <div>
        <h2 class="sky-sec-title">${escHtml(block.title || '目录结构')}</h2>
        ${block.caption ? `<p class="sky-sec-caption">${renderInlineMd(block.caption)}</p>` : ''}
      </div>
    </div>
    <div class="sky-tree">${rows}</div>`;
}

export function renderAskCard(ask) {
  const inputType = ask.multi ? 'checkbox' : 'radio';
  const name = `sky_ask_${escHtml(ask.id)}`;
  const opts = (ask.options || [])
    .map((opt, idx) => {
      return `<label class="sky-opt" data-ask-id="${escHtml(ask.id)}" data-opt-idx="${idx}" data-multi="${ask.multi ? 'true' : 'false'}">
        <input type="${inputType}" name="${name}" value="${escHtml(opt)}" />
        <span class="sky-opt-box" aria-hidden="true">
          <svg class="sky-check-svg" viewBox="0 0 16 16" fill="none"><path d="M3.5 8.5L6.6 11.5L12.5 4.8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </span>
        <span>${renderInlineMd(opt)}</span>
      </label>`;
    })
    .join('');
  return `<div id="ask_${escHtml(ask.id)}" class="sky-ask" data-ask-id="${escHtml(ask.id)}" data-ask-title="${escHtml(ask.prompt || ask.title || ask.id)}">
    <div class="sky-ask-title">
      <span>${renderInlineMd(ask.prompt || ask.title)}</span>
      <span class="sky-ref-chip" data-ask-state>待选</span>
    </div>
    <div class="sky-ask-opts">${opts}</div>
    <input type="text" class="sky-ask-note" data-ask-note="${escHtml(ask.id)}" placeholder="补充想法（可选）" />
  </div>`;
}
