/**
 * SkyShow Semantic Manuscript Parser (.skyshow.md -> Raw AST).
 * Parses compact 1/8-token markdown + typed :::block containers.
 */

function splitPipeFields(line) {
  // Split on ` | ` while preserving content cleanly
  const parts = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && line[i - 1] !== '\\') {
      inQuotes = !inQuotes;
      cur += ch;
      continue;
    }
    if (!inQuotes && ch === '|' && (line[i - 1] === ' ' || line[i + 1] === ' ')) {
      parts.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function parseKvFields(raw) {
  const parts = splitPipeFields(raw);
  const obj = {};
  const positional = [];
  for (const p of parts) {
    const m = p.match(/^([a-zA-Z_][a-zA-Z0-9_-]*):\s*(.*)$/);
    if (m) {
      obj[m[1]] = m[2].trim();
    } else {
      positional.push(p);
    }
  }
  return { obj, positional };
}

function parseHeaderAttrs(attrStr) {
  const attrs = {};
  const re = /([a-zA-Z_][a-zA-Z0-9_-]*)=(?:"([^"]*)"|'([^']*)'|([^\s]+))/g;
  let m;
  while ((m = re.exec(attrStr || ''))) {
    attrs[m[1]] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  return attrs;
}

function parseFrontmatter(text) {
  const norm = String(text || '').replace(/\r\n/g, '\n');
  if (!norm.startsWith('---\n')) {
    return { frontmatter: {}, body: norm };
  }
  const endIdx = norm.indexOf('\n---\n', 4);
  if (endIdx === -1) return { frontmatter: {}, body: norm };
  const raw = norm.slice(4, endIdx);
  const body = norm.slice(endIdx + 5);
  const fm = {};
  for (const line of raw.split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const idx = t.indexOf(':');
    if (idx === -1) continue;
    const k = t.slice(0, idx).trim();
    let v = t.slice(idx + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (k === 'tags') {
      fm.tags = v.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
    } else {
      fm[k] = v;
    }
  }
  return { frontmatter: fm, body };
}

function parseVerdictBlock(lines, attrs) {
  const block = { type: 'verdict', ...attrs, lead: '', highlight: '', takeaways: [] };
  let inTakeaways = false;
  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;
    if (t.startsWith('lead:')) {
      inTakeaways = false;
      block.lead = t.slice(5).trim();
    } else if (t.startsWith('highlight:')) {
      inTakeaways = false;
      block.highlight = t.slice(10).trim();
    } else if (t === 'takeaways:') {
      inTakeaways = true;
    } else if (inTakeaways && t.startsWith('-')) {
      block.takeaways.push(t.replace(/^-\s*/, '').trim());
    } else if (!block.lead) {
      block.lead = t;
    }
  }
  return block;
}

function parseMetricsBlock(lines, attrs) {
  const items = [];
  for (const line of lines) {
    const t = line.trim();
    if (!t.startsWith('-')) continue;
    const { obj, positional } = parseKvFields(t.replace(/^-\s*/, ''));
    items.push({
      label: obj.label || positional[0] || '',
      value: obj.value || positional[1] || '',
      note: obj.note || positional[2] || '',
      tone: obj.tone || 'neutral',
    });
  }
  return { type: 'metrics', ...attrs, items };
}

function parseTopologyBlock(lines, attrs) {
  const block = {
    type: 'topology',
    id: attrs.id || '',
    kind: attrs.kind || 'architecture',
    title: attrs.title || '',
    caption: attrs.caption || '',
    nodes: [],
    edges: [],
    steps: [],
    diagnosis: [],
  };
  let section = '';
  for (const line of lines) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    if (['nodes:', 'edges:', 'steps:', 'diagnosis:'].includes(t)) {
      section = t.slice(0, -1);
      continue;
    }
    if (!t.startsWith('-')) continue;
    const content = t.replace(/^-\s*/, '');
    const { obj, positional } = parseKvFields(content);
    if (section === 'nodes') {
      block.nodes.push({
        id: obj.id || positional[0] || '',
        label: obj.label || positional[1] || obj.id || '',
        group: obj.group || '核心',
        role: obj.role || 'core',
        detail: obj.detail || '',
        ref: obj.ref || '',
        badge: obj.badge || '',
      });
    } else if (section === 'edges') {
      block.edges.push({
        from: obj.from || positional[0] || '',
        to: obj.to || positional[1] || '',
        verb: obj.verb || obj.label || positional[2] || '',
        kind: obj.kind || 'sync',
        note: obj.note || '',
      });
    } else if (section === 'steps') {
      block.steps.push({
        title: obj.title || positional[0] || '',
        active: (obj.active || '').split(/[,，]/).map((s) => s.trim()).filter(Boolean),
        edge: obj.edge || '',
        note: obj.note || positional[1] || '',
        tone: obj.tone || 'accent',
      });
    } else if (section === 'diagnosis') {
      block.diagnosis.push({
        level: obj.level || 'info',
        title: obj.title || positional[0] || '',
        detail: obj.detail || positional[1] || '',
        target: obj.target || '',
      });
    }
  }
  return block;
}

function parsePlanBlock(lines, attrs) {
  const root = { children: [] };
  const stack = [{ indent: -1, node: root }];
  let lastClaim = null;

  for (const rawLine of lines) {
    if (!rawLine.trim()) continue;
    const indent = rawLine.match(/^(\s*)/)[1].length;
    const t = rawLine.trim();

    if (t.startsWith('- ')) {
      const rest = t.slice(2).trim();
      const levelMatch = rest.match(/^\[(what|how|where|scope|shared)\]\s*(.*)$/i);
      const level = levelMatch ? levelMatch[1].toLowerCase() : 'what';
      const payload = levelMatch ? levelMatch[2] : rest;
      const { obj, positional } = parseKvFields(payload);
      const claim = {
        level,
        text: positional[0] || obj.text || payload,
        tag: obj.tag || '',
        ref: obj.ref || '',
        exhibits: [],
        asks: [],
        children: [],
      };
      while (stack.length > 1 && stack[stack.length - 1].indent >= indent) {
        stack.pop();
      }
      stack[stack.length - 1].node.children.push(claim);
      stack.push({ indent, node: claim });
      lastClaim = claim;
    } else if (t.startsWith('exhibit:') && lastClaim) {
      const parts = splitPipeFields(t.slice(8).trim());
      const kind = (parts[0] || 'note').toLowerCase();
      if (kind === 'schema' || kind === 'code') {
        lastClaim.exhibits.push({
          kind,
          lang: parts[1] || 'text',
          content: parts.slice(2).join(' | '),
          editable: kind === 'schema',
        });
      } else {
        lastClaim.exhibits.push({
          kind,
          content: parts.slice(1).join(' | '),
          editable: false,
        });
      }
    } else if (t.startsWith('ask:') && lastClaim) {
      const parts = splitPipeFields(t.slice(4).trim());
      const id = parts[0] || `ask_${Math.random().toString(36).slice(2, 6)}`;
      const prompt = parts[1] || '';
      const kv = parseKvFields(parts.slice(2).join(' | ')).obj;
      const options = (kv.options || '')
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean);
      lastClaim.asks.push({
        id,
        prompt,
        options,
        defaultIndex: kv.default !== undefined ? Number(kv.default) : 0,
        multi: kv.multi === 'true',
      });
    }
  }

  return {
    type: 'plan',
    id: attrs.id || 'plan',
    title: attrs.title || '实施方案树',
    why: attrs.why || '',
    files: attrs.files || '',
    claims: root.children,
  };
}

function parseSandboxBlock(lines, attrs) {
  const block = {
    type: 'sandbox',
    id: attrs.id || 'sandbox',
    title: attrs.title || '因果互动实验室',
    question: attrs.question || '',
    controls: [],
    formulas: [],
    readouts: [],
    verdicts: [],
    chapters: [],
    scene3d: null,
  };
  let section = '';
  for (const rawLine of lines) {
    const t = rawLine.trim();
    if (!t || t.startsWith('#')) continue;
    if (['controls:', 'formulas:', 'readouts:', 'verdicts:', 'chapters:', 'scene3d:'].includes(t)) {
      section = t.slice(0, -1);
      if (section === 'scene3d' && !block.scene3d) block.scene3d = {};
      continue;
    }
    if (section === 'scene3d') {
      const idx = t.indexOf(':');
      if (idx !== -1) {
        block.scene3d[t.slice(0, idx).trim()] = t.slice(idx + 1).trim();
      }
      continue;
    }
    if (!t.startsWith('-')) continue;
    const { obj, positional } = parseKvFields(t.replace(/^-\s*/, ''));
    if (section === 'controls') {
      block.controls.push({
        id: obj.id || positional[0] || '',
        label: obj.label || obj.id || '',
        min: Number(obj.min ?? 0),
        max: Number(obj.max ?? 100),
        step: Number(obj.step ?? 1),
        default: Number(obj.default ?? obj.min ?? 0),
        unit: obj.unit || '',
        note: obj.note || '',
      });
    } else if (section === 'formulas') {
      block.formulas.push({
        id: obj.id || positional[0] || '',
        expr: obj.expr || positional[1] || '0',
      });
    } else if (section === 'readouts') {
      let targetMin = null;
      let targetMax = null;
      if (obj.target && obj.target.includes('..')) {
        const [a, b] = obj.target.split('..').map(Number);
        if (Number.isFinite(a) && Number.isFinite(b)) {
          targetMin = a;
          targetMax = b;
        }
      }
      block.readouts.push({
        id: obj.id || positional[0] || '',
        label: obj.label || obj.id || '',
        unit: obj.unit || '',
        target: obj.target || '',
        targetMin,
        targetMax,
      });
    } else if (section === 'verdicts') {
      block.verdicts.push({
        when: obj.when || 'default',
        tone: obj.tone || 'ok',
        title: obj.title || '',
        detail: obj.detail || '',
      });
    } else if (section === 'chapters') {
      const setMap = {};
      if (obj.set) {
        for (const pair of obj.set.split(',')) {
          const [k, v] = pair.split('=').map((s) => s.trim());
          if (k && v !== undefined) setMap[k] = Number(v);
        }
      }
      block.chapters.push({
        title: obj.title || positional[0] || '',
        set: setMap,
        interactive: obj.interactive === 'true',
        note: obj.note || positional[1] || '',
      });
    }
  }
  return block;
}

function parseScene3dBlock(lines, attrs) {
  const cfg = {
    type: 'scene3d',
    id: attrs.id || 'scene3d',
    title: attrs.title || '3D 正交剖面视图',
    preset: attrs.preset || 'cutaway-machine',
    caption: attrs.caption || '',
    layers: [],
  };
  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;
    if (t.startsWith('-')) {
      const { obj, positional } = parseKvFields(t.replace(/^-\s*/, ''));
      cfg.layers.push({
        name: obj.name || positional[0] || '',
        role: obj.role || positional[1] || '',
        metric: obj.metric || '',
      });
    } else {
      const idx = t.indexOf(':');
      if (idx !== -1) cfg[t.slice(0, idx).trim()] = t.slice(idx + 1).trim();
    }
  }
  return cfg;
}

function parseCompareBlock(lines, attrs) {
  let columns = [];
  const rows = [];
  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;
    if (t.startsWith('columns:')) {
      columns = splitPipeFields(t.slice(8).trim());
    } else if (t.startsWith('-')) {
      rows.push(splitPipeFields(t.replace(/^-\s*/, '')));
    }
  }
  return { type: 'compare', title: attrs.title || '核心对比', caption: attrs.caption || '', columns, rows };
}

function parseStepsBlock(lines, attrs) {
  const items = [];
  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;
    const m = t.match(/^(?:\d+\.|-)\s*(.*)$/);
    if (!m) continue;
    const parts = splitPipeFields(m[1]);
    items.push({
      title: parts[0] || '',
      detail: parts[1] || '',
      badge: parts[2] || '',
    });
  }
  return { type: 'steps', title: attrs.title || '演进路径', caption: attrs.caption || '', items };
}

function parseAskBlock(lines, attrs) {
  const options = [];
  for (const line of lines) {
    const t = line.trim();
    if (t.startsWith('-')) options.push(t.replace(/^-\s*/, '').trim());
  }
  return {
    type: 'ask',
    id: attrs.id || 'decision',
    title: attrs.title || '请确认方案选择',
    hint: attrs.hint || '',
    multi: attrs.multi === 'true',
    defaultIndex: attrs.default !== undefined ? Number(attrs.default) : 0,
    options,
  };
}

function parseChartBlock(lines, attrs) {
  let zoneMin = null;
  let zoneMax = null;
  if (attrs.zone && attrs.zone.includes('..')) {
    const [a, b] = attrs.zone.split('..').map(Number);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      zoneMin = a;
      zoneMax = b;
    }
  }
  const block = {
    type: 'chart',
    id: attrs.id || 'chart',
    kind: attrs.kind || 'curve',
    title: attrs.title || '机制与数据图',
    caption: attrs.caption || '',
    xUnit: attrs.xUnit || '',
    yUnit: attrs.yUnit || '',
    zoneMin,
    zoneMax,
    zoneLabel: attrs.zoneLabel || '',
    series: [],
    bars: [],
  };
  for (const raw of lines) {
    const t = raw.trim();
    if (!t || t.startsWith('#')) continue;
    if (!t.startsWith('-')) continue;
    const { obj, positional } = parseKvFields(t.replace(/^-\s*/, ''));
    if (obj.points) {
      const pts = obj.points
        .split(/[,，]/)
        .map((pair) => pair.trim().split(':').map(Number))
        .filter((p) => p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]));
      block.series.push({
        label: obj.label || positional[0] || '曲线',
        tone: obj.tone || 'accent',
        points: pts,
      });
    } else {
      block.bars.push({
        label: obj.label || positional[0] || '',
        value: Number(obj.value ?? positional[1] ?? 0),
        display: obj.display || '',
        unit: obj.unit || '',
        note: obj.note || positional[2] || '',
        tone: obj.tone || 'accent',
      });
    }
  }
  return block;
}

function parseCasesBlock(lines, attrs) {
  const items = [];
  for (const raw of lines) {
    const t = raw.trim();
    if (!t.startsWith('-')) continue;
    const { obj, positional } = parseKvFields(t.replace(/^-\s*/, ''));
    items.push({
      title: obj.title || positional[0] || '',
      metric: obj.metric || '',
      tone: obj.tone || 'neutral',
      symptom: obj.symptom || obj.detail || positional[1] || '',
      action: obj.action || obj.fix || positional[2] || '',
    });
  }
  return {
    type: 'cases',
    id: attrs.id || 'cases',
    title: attrs.title || '典型场景对照',
    caption: attrs.caption || '',
    items,
  };
}

function parseMockupBlock(lines, attrs) {
  const states = [];
  let cur = null;
  for (const raw of lines) {
    const t = raw.trim();
    if (!t || t.startsWith('#')) continue;
    if (t.startsWith('state:')) {
      cur = { tab: t.slice(6).trim(), headline: '', body: '', rows: [], actions: [] };
      states.push(cur);
      continue;
    }
    if (!cur) {
      cur = { tab: '默认态', headline: '', body: '', rows: [], actions: [] };
      states.push(cur);
    }
    if (t.startsWith('headline:')) cur.headline = t.slice(9).trim();
    else if (t.startsWith('body:')) cur.body = t.slice(5).trim();
    else if (t.startsWith('actions:')) {
      cur.actions = t.slice(8).split('|').map((s) => s.trim()).filter(Boolean);
    } else if (t.startsWith('-')) {
      const { obj, positional } = parseKvFields(t.replace(/^-\s*/, ''));
      cur.rows.push({
        label: obj.label || positional[0] || '',
        value: obj.value || positional[1] || '',
        tone: obj.tone || 'neutral',
      });
    }
  }
  return {
    type: 'mockup',
    id: attrs.id || 'mockup',
    device: attrs.device || 'desktop',
    title: attrs.title || '界面交互原型',
    windowTitle: attrs.windowTitle || '',
    caption: attrs.caption || '',
    states,
  };
}

function parseCodeBlock(lines, attrs) {
  return {
    type: 'code',
    lang: attrs.lang || 'text',
    title: attrs.title || '',
    ref: attrs.ref || '',
    content: lines.join('\n'),
  };
}

export function parseManuscript(source) {
  if (source && typeof source === 'object' && Array.isArray(source.blocks)) {
    return source;
  }
  const { frontmatter, body } = parseFrontmatter(source);
  const lines = body.split('\n');
  const blocks = [];
  let proseBuf = [];

  const flushProse = () => {
    const text = proseBuf.join('\n').trim();
    if (text) blocks.push({ type: 'prose', markdown: text });
    proseBuf = [];
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const openMatch = line.match(/^:::([a-zA-Z0-9_-]+)(?:\s+(.*))?$/);
    if (openMatch) {
      flushProse();
      const btype = openMatch[1].toLowerCase();
      const attrs = parseHeaderAttrs(openMatch[2] || '');
      const inner = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ':::') {
        inner.push(lines[i]);
        i++;
      }
      if (i < lines.length && lines[i].trim() === ':::') i++;

      if (btype === 'verdict') blocks.push(parseVerdictBlock(inner, attrs));
      else if (btype === 'metrics') blocks.push(parseMetricsBlock(inner, attrs));
      else if (btype === 'topology') blocks.push(parseTopologyBlock(inner, attrs));
      else if (btype === 'plan') blocks.push(parsePlanBlock(inner, attrs));
      else if (btype === 'sandbox') blocks.push(parseSandboxBlock(inner, attrs));
      else if (btype === 'scene3d') blocks.push(parseScene3dBlock(inner, attrs));
      else if (btype === 'compare') blocks.push(parseCompareBlock(inner, attrs));
      else if (btype === 'steps') blocks.push(parseStepsBlock(inner, attrs));
      else if (btype === 'ask') blocks.push(parseAskBlock(inner, attrs));
      else if (btype === 'code') blocks.push(parseCodeBlock(inner, attrs));
      else if (btype === 'chart') blocks.push(parseChartBlock(inner, attrs));
      else if (btype === 'cases') blocks.push(parseCasesBlock(inner, attrs));
      else if (btype === 'mockup') blocks.push(parseMockupBlock(inner, attrs));
      else blocks.push({ type: 'prose', markdown: inner.join('\n') });
      continue;
    }
    proseBuf.push(line);
    i++;
  }
  flushProse();

  // Extract H1 title from prose if omitted in frontmatter
  if (!frontmatter.title) {
    for (const b of blocks) {
      if (b.type === 'prose') {
        const m = b.markdown.match(/^#\s+(.+)$/m);
        if (m) {
          frontmatter.title = m[1].trim();
          b.markdown = b.markdown.replace(/^#\s+.+\n?/, '').trim();
          break;
        }
      }
    }
  }

  return {
    frontmatter,
    blocks: blocks.filter((b) => b.type !== 'prose' || b.markdown.length > 0),
  };
}
