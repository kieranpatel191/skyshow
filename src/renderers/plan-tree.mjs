/**
 * Inverted-Pyramid Claim Tree Renderer (Why > What > How > Where).
 * Fuses html-plan's progressive disclosure & inline Respond loop with museum-grade restraint.
 */
import crypto from 'node:crypto';
import { escHtml, renderInlineMd, renderAskCard, renderHighlightedCode } from './blocks.mjs';

const LEVEL_LABELS = {
  what: '做什么',
  how: '怎么跑',
  where: '在哪改',
  shared: '共享结构',
  scope: '边界范围',
};

function stableSchemaKey(claim, ex, idx) {
  const anchor = claim.ref || claim.text || ex.lang || 'schema';
  const hash = crypto.createHash('sha1').update(`${anchor}|${ex.lang || ''}|${idx}`).digest('hex').slice(0, 8);
  return `schema_${hash}`;
}

function renderExhibit(ex, claim, idx) {
  if (ex.kind === 'schema') {
    const schemaId = stableSchemaKey(claim, ex, idx);
    return `<div class="sky-exhibit" data-schema-wrap="${escHtml(schemaId)}">
      <div class="sky-exhibit-bar">
        <span>数据结构 (${escHtml(ex.lang)})</span>
        <div style="display:flex;align-items:center;gap:6px;">
          <span class="sky-ref-chip" data-schema-status>可直接修改</span>
          <button type="button" class="sky-btn sky-btn-ghost is-hidden" data-schema-revert="${escHtml(schemaId)}" style="padding:2px 7px;font-size:11px;">还原</button>
        </div>
      </div>
      <textarea class="sky-schema-edit" rows="${Math.max(3, String(ex.content || '').split('\n').length + 1)}" data-schema-id="${escHtml(schemaId)}" data-schema-orig="${escHtml(ex.content)}">${escHtml(ex.content)}</textarea>
    </div>`;
  }
  if (ex.kind === 'calls') {
    const opSymbols = { add: '+', mod: '~', del: '−', ctx: '·' };
    const rowsHtml = (ex.rows || [])
      .map((r) => {
        const indentPx = Math.min(5, Math.max(0, r.depth || 0)) * 16;
        const refBtn = r.ref
          ? `<button type="button" class="sky-call-ref" data-call-jump="${escHtml(r.ref)}" title="定位到代码与修改说明">${escHtml(r.ref)}</button>`
          : '';
        return `<div class="sky-call-row" data-op="${escHtml(r.op || 'ctx')}" style="padding-left:${10 + indentPx}px;">
          <span class="sky-call-op">${opSymbols[r.op] || '·'}</span>
          <span class="sky-call-name">${escHtml(r.text)}</span>
          ${refBtn}
        </div>`;
      })
      .join('');
    return `<div class="sky-exhibit">
      <div class="sky-exhibit-bar">
        <span>调用链变更 · 点击右侧路径直达改动位置</span>
        <span class="sky-ref-chip">+ 新增 · ~ 修改 · − 移除</span>
      </div>
      <div class="sky-calls">${rowsHtml}</div>
    </div>`;
  }
  if (ex.kind === 'code') {
    return `<div class="sky-exhibit"${ex.ref ? ` data-claim-at="${escHtml(ex.ref)}"` : ''}>
      <div class="sky-exhibit-bar">
        <span>代码变更 · ${escHtml(ex.lang)}</span>
        ${ex.ref ? `<span class="sky-ref-chip">${escHtml(ex.ref)}</span>` : ''}
      </div>
      ${renderHighlightedCode(ex.content, ex.lang, ex.ref || '')}
    </div>`;
  }
  return `<div class="sky-exhibit">
    <div class="sky-exhibit-bar"><span>界面 / 行为示意</span></div>
    <div class="sky-mock-box">${renderInlineMd(ex.content)}</div>
  </div>`;
}

function renderClaim(claim, depth, pathPrefix) {
  const claimId = `${pathPrefix}_${depth}`;
  const collapsed = depth >= 2 ? ' is-collapsed' : '';
  const hasBody = (claim.exhibits?.length || 0) + (claim.asks?.length || 0) + (claim.children?.length || 0) > 0;
  const levelLabel = claim.tag || LEVEL_LABELS[claim.level] || claim.level;

  const exhibitsHtml = (claim.exhibits || []).map((ex, i) => renderExhibit(ex, claim, i)).join('');
  const asksHtml = (claim.asks || []).map((a) => renderAskCard(a)).join('');
  const childrenHtml = (claim.children || [])
    .map((ch, i) => renderClaim(ch, depth + 1, `${claimId}_${i}`))
    .join('');

  return `<div class="sky-claim${collapsed}" data-depth="${depth}" data-level="${escHtml(claim.level)}"${claim.ref ? ` data-claim-at="${escHtml(claim.ref)}"` : ''}>
    <div class="sky-claim-head">
      <button type="button" class="sky-claim-toggle" data-claim-toggle aria-expanded="${collapsed ? 'false' : 'true'}">
        <span class="sky-claim-caret">${hasBody ? '▾' : '·'}</span>
        <span class="sky-level-tag">${escHtml(levelLabel)}</span>
        <span>${renderInlineMd(claim.text)}</span>
      </button>
      <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;max-width:100%;">
        ${claim.ref && !String(claim.text || '').includes(claim.ref) ? `<span class="sky-ref-chip">${escHtml(claim.ref)}</span>` : ''}
        <button type="button" class="sky-comment-trigger" data-comment-target="${escHtml(claim.text.slice(0, 36))}">批注</button>
      </div>
    </div>
    ${hasBody ? `<div class="sky-collapse"><div class="sky-collapse-inner sky-claim-body">${exhibitsHtml}${asksHtml}${childrenHtml}</div></div>` : ''}
  </div>`;
}

function collectPlanAsks(claims, out = []) {
  for (const c of claims || []) {
    for (const a of c.asks || []) out.push(a);
    collectPlanAsks(c.children || [], out);
  }
  return out;
}

export function renderPlanTree(block) {
  const whyHtml = block.why
    ? `<details class="sky-plan-why" open>
        <summary>背景与诉求${block.files ? ` · ${escHtml(block.files)}` : ''}</summary>
        <p style="margin:8px 0 0;">${renderInlineMd(block.why)}</p>
      </details>`
    : '';

  const asks = collectPlanAsks(block.claims || []);
  const askJumpHtml = asks.length
    ? `<div class="sky-plan-asks-bar" role="navigation" aria-label="待拍板快捷跳转">
        <span class="sky-plan-asks-lbl">待拍板 ${asks.length} 项</span>
        <div class="sky-plan-asks-pills">
          ${asks
            .map(
              (a, idx) =>
                `<a href="#ask_${escHtml(a.id)}" class="sky-plan-ask-pill" data-ask-jump="${escHtml(a.id)}">${idx + 1}. ${escHtml((a.prompt || a.title || a.id).replace(/[？?].*$/, '').slice(0, 18))}</a>`
            )
            .join('')}
        </div>
      </div>`
    : '';

  const claimsHtml = (block.claims || []).map((c, i) => renderClaim(c, 0, `${block.id}_${i}`)).join('');

  return `<div class="sky-sec-head">
      <div>
        <h2 class="sky-sec-title">${escHtml(block.title || '实施方案')}</h2>
      </div>
      <div class="sky-seg" data-seg data-plan-depth-seg="${escHtml(block.id)}" role="group" aria-label="展开层级">
        <span class="sky-seg-thumb" data-seg-thumb aria-hidden="true"></span>
        <button type="button" data-plan-depth="overview" aria-pressed="false">概览</button>
        <button type="button" data-plan-depth="standard" aria-pressed="true">标准</button>
        <button type="button" data-plan-depth="all" aria-pressed="false">全部</button>
      </div>
    </div>
    <div data-plan-root="${escHtml(block.id)}">
      ${whyHtml}
      ${askJumpHtml}
      ${claimsHtml}
    </div>`;
}
