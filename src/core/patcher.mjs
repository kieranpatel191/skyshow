/**
 * SkyShow Non-Destructive Incremental Manuscript Patcher.
 * Enables block-level & frontmatter surgical edits without rewriting the entire
 * .skyshow.md document or losing user checkmarks, comments, and schema drafts.
 */

export function extractManuscriptBlocks(source) {
  const norm = String(source || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const lines = norm.split('\n');
  let frontmatterRange = null;
  let bodyStartIdx = 0;

  // Locate frontmatter if present
  let firstNonEmpty = 0;
  while (firstNonEmpty < lines.length && !lines[firstNonEmpty].trim()) firstNonEmpty++;
  if (firstNonEmpty < lines.length && /^---[ \t]*$/.test(lines[firstNonEmpty])) {
    for (let j = firstNonEmpty + 1; j < lines.length; j++) {
      if (/^---[ \t]*$/.test(lines[j])) {
        frontmatterRange = { start: firstNonEmpty, end: j };
        bodyStartIdx = j + 1;
        break;
      }
    }
  }

  const blocks = [];
  let i = bodyStartIdx;
  let autoIdx = 0;
  while (i < lines.length) {
    const m = lines[i].match(/^:::([a-zA-Z0-9_-]+)(?:\s+(.*))?$/);
    if (m) {
      autoIdx++;
      const type = m[1].toLowerCase();
      const attrStr = m[2] || '';
      const idMatch = attrStr.match(/\bid=(?:"([^"]*)"|'([^']*)'|([^\s]+))/);
      const id = (idMatch && (idMatch[1] ?? idMatch[2] ?? idMatch[3])) || `${type}_${autoIdx}`;
      const start = i;
      i++;
      while (i < lines.length && lines[i].trim() !== ':::') i++;
      const end = i < lines.length ? i : lines.length - 1;
      if (i < lines.length && lines[i].trim() === ':::') i++;
      blocks.push({
        type,
        id,
        start,
        end,
        raw: lines.slice(start, end + 1).join('\n'),
      });
      continue;
    }
    i++;
  }

  return { lines, frontmatterRange, blocks };
}

function setFrontmatterFields(source, fields) {
  const { lines, frontmatterRange } = extractManuscriptBlocks(source);
  const entries = Object.entries(fields || {}).filter(([k]) => k && typeof k === 'string');
  if (!entries.length) return source;

  if (!frontmatterRange) {
    const fmLines = ['---', ...entries.map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`), '---', ''];
    return [...fmLines, ...lines].join('\n');
  }

  const fmLines = lines.slice(frontmatterRange.start + 1, frontmatterRange.end);
  for (const [k, rawVal] of entries) {
    const valStr = Array.isArray(rawVal) ? rawVal.join(', ') : String(rawVal ?? '');
    const keyRe = new RegExp(`^\\s*${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*:`);
    const existingIdx = fmLines.findIndex((l) => keyRe.test(l));
    if (existingIdx !== -1) {
      fmLines[existingIdx] = `${k}: ${valStr}`;
    } else {
      fmLines.push(`${k}: ${valStr}`);
    }
  }
  const out = [
    ...lines.slice(0, frontmatterRange.start + 1),
    ...fmLines,
    ...lines.slice(frontmatterRange.end),
  ];
  return out.join('\n');
}

export function applyManuscriptPatch(source, operations = []) {
  let current = String(source || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const errors = [];
  let appliedCount = 0;

  if (!Array.isArray(operations) || operations.length === 0) {
    return { ok: false, manuscript: current, appliedCount: 0, errors: ['operations 必须是非空数组'] };
  }

  for (let idx = 0; idx < operations.length; idx++) {
    const op = operations[idx] || {};
    const kind = op.op || op.type;

    if (kind === 'set_frontmatter') {
      const fields = op.fields && typeof op.fields === 'object'
        ? op.fields
        : (op.key ? { [op.key]: op.value } : null);
      if (!fields) {
        errors.push(`op[${idx}] set_frontmatter 缺少 fields 或 key/value`);
        continue;
      }
      current = setFrontmatterFields(current, fields);
      appliedCount++;
      continue;
    }

    if (kind === 'append_block') {
      const content = String(op.content || '').trim();
      if (!content) {
        errors.push(`op[${idx}] append_block 缺少 content`);
        continue;
      }
      current = `${current.trimEnd()}\n\n${content}\n`;
      appliedCount++;
      continue;
    }

    if (kind === 'replace_text') {
      const target = String(op.target || '');
      if (!target) {
        errors.push(`op[${idx}] replace_text 缺少 target`);
        continue;
      }
      if (!current.includes(target)) {
        errors.push(`op[${idx}] replace_text 未在源稿中找到目标片段`);
        continue;
      }
      current = op.replaceAll
        ? current.split(target).join(String(op.replacement ?? ''))
        : current.replace(target, String(op.replacement ?? ''));
      appliedCount++;
      continue;
    }

    if (kind === 'replace_block' || kind === 'delete_block' || kind === 'insert_after' || kind === 'insert_before') {
      const blockId = String(op.blockId || '').trim();
      const { lines, blocks } = extractManuscriptBlocks(current);
      const found = blocks.find((b) => b.id === blockId) || blocks.find((b) => b.type === blockId);
      if (!found) {
        const avail = blocks.map((b) => `${b.id} (${b.type})`).join(', ') || '无';
        errors.push(`op[${idx}] ${kind} 未找到区块 "${blockId}"；可用区块：[${avail}]`);
        continue;
      }
      if (kind === 'delete_block') {
        const nextLines = [...lines.slice(0, found.start), ...lines.slice(found.end + 1)];
        current = nextLines.join('\n').replace(/\n{3,}/g, '\n\n');
        appliedCount++;
        continue;
      }
      const content = String(op.content || '').trim();
      if (!content) {
        errors.push(`op[${idx}] ${kind} 缺少 content`);
        continue;
      }
      const patchLines = content.split('\n');
      let nextLines;
      if (kind === 'replace_block') {
        nextLines = [...lines.slice(0, found.start), ...patchLines, ...lines.slice(found.end + 1)];
      } else if (kind === 'insert_after') {
        nextLines = [...lines.slice(0, found.end + 1), '', ...patchLines, ...lines.slice(found.end + 1)];
      } else {
        nextLines = [...lines.slice(0, found.start), ...patchLines, '', ...lines.slice(found.start)];
      }
      current = nextLines.join('\n');
      appliedCount++;
      continue;
    }

    errors.push(`op[${idx}] 未知操作类型 "${kind}"（支持 set_frontmatter | replace_block | insert_after | insert_before | append_block | delete_block | replace_text）`);
  }

  return {
    ok: errors.length === 0,
    manuscript: current.endsWith('\n') ? current : `${current}\n`,
    appliedCount,
    errors,
  };
}
