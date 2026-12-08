/**
 * SkyShow Semantic Manuscript Parser (.skyshow.md -> Raw AST).
 * Parses compact 1/8-token markdown + typed :::block containers.
 */

function splitPipeFields(line) {
  // Split on single ` | ` while preserving quoted strings AND logical `||` operators cleanly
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
    if (!inQuotes && ch === '|') {
      // Never split logical OR (`||`) inside expressions like `when: x < 10 || x > 30`
      if (line[i + 1] === '|' || line[i - 1] === '|') {
        cur += ch;
        continue;
      }
      if (line[i - 1] === ' ' || line[i + 1] === ' ') {
        parts.push(cur.trim());
        cur = '';
        continue;
      }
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
  const norm = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const trimmedLead = norm.replace(/^[ \t]*\n+/, '');
  const openMatch = trimmedLead.match(/^---[ \t]*\n/);
  if (!openMatch) {
    return { frontmatter: {}, body: norm, bodyStartLine: 1 };
  }
  const rest = trimmedLead.slice(openMatch[0].length);
  const closeMatch = rest.match(/\n---[ \t]*(?:\n|$)/);
  if (!closeMatch) return { frontmatter: {}, body: norm, bodyStartLine: 1 };
  const raw = rest.slice(0, closeMatch.index);
  const body = rest.slice(closeMatch.index + closeMatch[0].length);
  const prefixLines = (norm.length - trimmedLead.length > 0 ? norm.slice(0, norm.length - trimmedLead.length).split('\n').length - 1 : 0);
  const bodyStartLine = prefixLines + 1 + raw.split('\n').length + 2;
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
  return { frontmatter: fm, body, bodyStartLine };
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
    dimensions: [],
    scenarios: [],
  };
  let section = '';
  for (const line of lines) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    if (['nodes:', 'edges:', 'steps:', 'diagnosis:', 'dimensions:', 'scenarios:'].includes(t)) {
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
        fields: obj.fields ? obj.fields.split(/[,，;]/).map((s) => s.trim()).filter(Boolean) : [],
        start: obj.start !== undefined ? Number(obj.start) : null,
        duration: obj.duration !== undefined ? Number(obj.duration) : null,
        col: obj.col !== undefined ? Number(obj.col) : null,
        row: obj.row !== undefined ? Number(obj.row) : null,
      });
    } else if (section === 'edges') {
      block.edges.push({
        from: obj.from || positional[0] || '',
        to: obj.to || positional[1] || '',
        verb: obj.verb || obj.label || positional[2] || '',
        kind: obj.kind || 'sync',
        note: obj.note || '',
        noteOn: obj.noteOn || '',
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
    } else if (section === 'dimensions') {
      block.dimensions.push({
        label: obj.label || positional[0] || '',
        key: obj.key === 'true',
      });
    } else if (section === 'scenarios') {
      block.scenarios.push({
        title: obj.title || positional[0] || '',
        fault: (obj.fault || '').split(/[,，]/).map((s) => s.trim()).filter(Boolean),
        active: (obj.active || '').split(/[,，]/).map((s) => s.trim()).filter(Boolean),
        edges: (obj.edges || obj.edge || '').split(/[,，]/).map((s) => s.trim()).filter(Boolean),
        note: obj.note || positional[1] || '',
        tone: obj.tone || 'accent',
      });
    }
  }
  return block;
}

function parseCallRow(rawStr, baseDepth = 0) {
  const s = String(rawStr || '').trim();
  if (!s) return null;
  let op = 'ctx';
  let rest = s;
  if (rest.startsWith('+ ')) { op = 'add'; rest = rest.slice(2).trim(); }
  else if (rest.startsWith('~ ')) { op = 'mod'; rest = rest.slice(2).trim(); }
  else if (rest.startsWith('- ')) { op = 'del'; rest = rest.slice(2).trim(); }
  let ref = '';
  let text = rest;
  const atIdx = rest.lastIndexOf(' @ ');
  if (atIdx !== -1) {
    text = rest.slice(0, atIdx).trim();
    ref = rest.slice(atIdx + 3).trim();
  }
  return { op, text, ref, depth: baseDepth };
}

function parsePlanBlock(lines, attrs) {
  const root = { children: [] };
  const stack = [{ indent: -1, node: root }];
  let lastClaim = null;
  let activeExhibit = null;
  let activeExhibitIndent = -1;

  for (const rawLine of lines) {
    if (!rawLine.trim()) {
      if (activeExhibit && (activeExhibit.kind === 'code' || activeExhibit.kind === 'schema')) {
        activeExhibit._lines.push('');
      }
      continue;
    }
    const indent = rawLine.match(/^(\s*)/)[1].length;
    const t = rawLine.trim();

    if (activeExhibit && indent > activeExhibitIndent && !t.startsWith('exhibit:') && !t.startsWith('ask:') && !(t.startsWith('- [') && /^-\s*\[(what|how|where|scope|shared)\]/i.test(t))) {
      if (activeExhibit.kind === 'calls') {
        const depth = Math.max(0, Math.floor((indent - activeExhibitIndent - 2) / 2));
        const row = parseCallRow(t, depth);
        if (row) activeExhibit.rows.push(row);
      } else {
        activeExhibit._lines.push(rawLine.slice(Math.min(indent, activeExhibitIndent + 2)));
      }
      continue;
    }
    activeExhibit = null;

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
      if (kind === 'calls') {
        const rows = [];
        const inline = parts.slice(1).join(' | ');
        if (inline) {
          for (const seg of inline.split(';')) {
            const r = parseCallRow(seg, 0);
            if (r) rows.push(r);
          }
        }
        const ex = { kind: 'calls', title: '', rows, editable: false };
        lastClaim.exhibits.push(ex);
        activeExhibit = ex;
        activeExhibitIndent = indent;
      } else if (kind === 'schema' || kind === 'code') {
        const restStr = parts.slice(2).join(' | ');
        const isRefOnly = /^[\w./-]+\.[a-z0-9]+(?::\d+)?$/i.test(restStr);
        const ex = {
          kind,
          lang: parts[1] || 'text',
          ref: isRefOnly ? restStr : '',
          content: isRefOnly ? '' : restStr,
          _lines: [],
          editable: kind === 'schema',
        };
        lastClaim.exhibits.push(ex);
        activeExhibit = ex;
        activeExhibitIndent = indent;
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

  // Finalize multiline code/schema exhibits
  const finalizeExhibits = (claims) => {
    for (const c of claims || []) {
      for (const ex of c.exhibits || []) {
        if (ex._lines && ex._lines.length) {
          const joined = ex._lines.join('\n').trimEnd();
          ex.content = ex.content ? `${ex.content}\n${joined}` : joined;
        } else if (typeof ex.content === 'string' && ex.content.includes('\\n')) {
          ex.content = ex.content.replace(/\\n/g, '\n');
        }
        delete ex._lines;
      }
      if (c.children?.length) finalizeExhibits(c.children);
    }
  };
  finalizeExhibits(root.children);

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
    if (!t || t.startsWith('#')) continue;
    if (t.startsWith('-') || /^layer\s*:/i.test(t)) {
      const clean = t.startsWith('-') ? t.replace(/^-\s*/, '') : t.replace(/^layer\s*:\s*/i, '');
      const { obj, positional } = parseKvFields(clean);
      cfg.layers.push({
        id: obj.id || positional[0] || `layer_${cfg.layers.length + 1}`,
        label: obj.label || obj.name || positional[1] || positional[0] || `层级 ${cfg.layers.length + 1}`,
        shape: obj.shape || obj.role || 'slab',
        tone: obj.tone || 'neutral',
        detail: obj.detail || obj.metric || positional[2] || '',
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
    const positional = [];
    let camera = null;
    let scenario = null;
    let chapter = null;
    for (const seg of parts) {
      const kvM = seg.match(/^(camera|scenario|chapter)\s*:\s*(.+)$/i);
      if (kvM) {
        const k = kvM[1].toLowerCase();
        const v = kvM[2].trim();
        if (k === 'camera') {
          const camObj = {};
          for (const pair of v.split(/[,，]/)) {
            const [ck, cv] = pair.split('=').map((s) => s.trim());
            if (!ck || cv === undefined) continue;
            if (ck === 'az' || ck === 'el' || ck === 'xray') {
              const num = Number(cv);
              if (Number.isFinite(num)) camObj[ck] = num;
            } else if (ck === 'explode' || ck === 'exploded') {
              camObj.exploded = cv === '1' || cv === 'true';
            } else if (ck === 'focus' || ck === 'focusPart') {
              camObj.focusPart = cv;
            }
          }
          if (Object.keys(camObj).length) camera = camObj;
        } else if (k === 'scenario') {
          const n = Number(v);
          if (Number.isFinite(n)) scenario = n;
        } else if (k === 'chapter') {
          const n = Number(v);
          if (Number.isFinite(n)) chapter = n;
        }
      } else {
        positional.push(seg);
      }
    }
    items.push({
      title: positional[0] || '',
      detail: positional[1] || '',
      badge: positional[2] || '',
      camera,
      scenario,
      chapter,
    });
  }
  const hasStageHooks = items.some((it) => it.camera || it.scenario !== null || it.chapter !== null);
  return {
    type: 'steps',
    id: attrs.id || '',
    title: attrs.title || '演进路径',
    caption: attrs.caption || '',
    scrolly: attrs.scrolly === 'true' || hasStageHooks,
    target: attrs.target || '',
    items,
  };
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
    bindSandbox: attrs.bindSandbox || '',
    bindX: attrs.bindX || '',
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
        value: Number(obj.value ?? obj.duration ?? positional[1] ?? 0),
        start: obj.start !== undefined ? Number(obj.start) : null,
        duration: obj.duration !== undefined ? Number(obj.duration) : null,
        display: obj.display || '',
        unit: obj.unit || attrs.unit || attrs.xUnit || '',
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
      preset: obj.preset || '',
      presetLabel: obj.presetLabel || '',
      fixPreset: obj.fixPreset || '',
      fixLabel: obj.fixLabel || '',
      match: obj.match || '',
    });
  }
  return {
    type: 'cases',
    id: attrs.id || 'cases',
    title: attrs.title || '典型场景对照',
    caption: attrs.caption || '',
    targetSandbox: attrs.targetSandbox || '',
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
      cur = { tab: t.slice(6).trim(), headline: '', body: '', to: '', subject: '', menu: [], rows: [], actions: [], pins: [] };
      states.push(cur);
      continue;
    }
    if (!cur) {
      cur = { tab: '默认态', headline: '', body: '', to: '', subject: '', menu: [], rows: [], actions: [], pins: [] };
      states.push(cur);
    }
    if (t.startsWith('headline:')) cur.headline = t.slice(9).trim();
    else if (t.startsWith('body:')) cur.body = t.slice(5).trim();
    else if (t.startsWith('to:')) cur.to = t.slice(3).trim();
    else if (t.startsWith('subject:')) cur.subject = t.slice(8).trim();
    else if (t.startsWith('menu:')) {
      cur.menu = splitPipeFields(t.slice(5).trim()).map((item) => {
        const active = item.startsWith('*');
        const clean = active ? item.slice(1).trim() : item;
        const [label, hint = ''] = clean.split('::').map((s) => s.trim());
        return { label, hint, active };
      });
    } else if (t.startsWith('pin:')) {
      const parts = splitPipeFields(t.slice(4).trim());
      cur.pins.push({ badge: parts[0] || '1', title: parts[1] || '', detail: parts[2] || '', jumpRef: parts[3] || '' });
    } else if (t.startsWith('actions:')) {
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
    frame: attrs.frame || 'card',
    title: attrs.title || '界面交互原型',
    windowTitle: attrs.windowTitle || '',
    caption: attrs.caption || '',
    states,
  };
}

function parseKvBlock(lines, attrs) {
  const items = [];
  for (const raw of lines) {
    const t = raw.trim();
    if (!t || t.startsWith('#')) continue;
    if (t.startsWith('-')) {
      const { obj, positional } = parseKvFields(t.replace(/^-\s*/, ''));
      items.push({
        key: obj.key || obj.label || positional[0] || '',
        value: obj.val || obj.value || positional[1] || '',
        note: obj.note || positional[2] || '',
        tone: obj.tone || 'neutral',
      });
    } else {
      const idx = t.indexOf(':');
      if (idx !== -1) {
        items.push({ key: t.slice(0, idx).trim(), value: t.slice(idx + 1).trim(), note: '', tone: 'neutral' });
      }
    }
  }
  return {
    type: 'kv',
    id: attrs.id || '',
    title: attrs.title || '',
    caption: attrs.caption || '',
    cols: Number(attrs.cols) === 2 ? 2 : 1,
    items,
  };
}

function parseCalloutBlock(lines, attrs) {
  return {
    type: 'callout',
    id: attrs.id || '',
    tone: attrs.tone || 'info',
    title: attrs.title || '',
    markdown: lines.join('\n').trim(),
  };
}

function parseTreeBlock(lines, attrs) {
  const items = [];
  for (const raw of lines) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    const indent = raw.match(/^(\s*)/)[1].length;
    const cleaned = raw.trim().replace(/^-\s*/, '');
    const parts = splitPipeFields(cleaned);
    const name = parts[0] || '';
    const { obj, positional } = parseKvFields(parts.slice(1).join(' | '));
    items.push({
      depth: Math.floor(indent / 2),
      name,
      isDir: name.endsWith('/'),
      note: obj.note || positional[0] || '',
      badge: obj.badge || '',
      tone: obj.tone || 'neutral',
    });
  }
  return {
    type: 'tree',
    id: attrs.id || '',
    title: attrs.title || '目录结构',
    caption: attrs.caption || '',
    items,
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

const KNOWN_BLOCK_TYPES = new Set([
  'verdict', 'metrics', 'topology', 'plan', 'sandbox', 'scene3d',
  'compare', 'steps', 'ask', 'code', 'chart', 'cases', 'mockup',
  'kv', 'callout', 'tree',
]);

export function parseManuscript(source) {
  if (source && typeof source === 'object' && Array.isArray(source.blocks)) {
    return source;
  }
  const { frontmatter, body, bodyStartLine = 1 } = parseFrontmatter(source);
  const lines = body.split('\n');
  const blocks = [];
  const parseWarnings = [];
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
      const openLineNum = bodyStartLine + i;
      const btype = openMatch[1].toLowerCase();
      const attrs = parseHeaderAttrs(openMatch[2] || '');
      const inner = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ':::') {
        inner.push(lines[i]);
        i++;
      }
      const closed = i < lines.length && lines[i].trim() === ':::';
      if (closed) {
        i++;
      } else {
        parseWarnings.push({
          code: 'W08_UNCLOSED_BLOCK',
          line: openLineNum,
          message: `第 ${openLineNum} 行开启的 :::${btype} 缺少闭合标记 ":::"`,
          hint: `在 :::${btype} 内容末尾补一行单独的 ":::"。`,
        });
      }

      let parsedBlock = null;
      if (btype === 'verdict') parsedBlock = parseVerdictBlock(inner, attrs);
      else if (btype === 'metrics') parsedBlock = parseMetricsBlock(inner, attrs);
      else if (btype === 'topology') parsedBlock = parseTopologyBlock(inner, attrs);
      else if (btype === 'plan') parsedBlock = parsePlanBlock(inner, attrs);
      else if (btype === 'sandbox') parsedBlock = parseSandboxBlock(inner, attrs);
      else if (btype === 'scene3d') parsedBlock = parseScene3dBlock(inner, attrs);
      else if (btype === 'compare') parsedBlock = parseCompareBlock(inner, attrs);
      else if (btype === 'steps') parsedBlock = parseStepsBlock(inner, attrs);
      else if (btype === 'ask') parsedBlock = parseAskBlock(inner, attrs);
      else if (btype === 'code') parsedBlock = parseCodeBlock(inner, attrs);
      else if (btype === 'chart') parsedBlock = parseChartBlock(inner, attrs);
      else if (btype === 'cases') parsedBlock = parseCasesBlock(inner, attrs);
      else if (btype === 'mockup') parsedBlock = parseMockupBlock(inner, attrs);
      else if (btype === 'kv') parsedBlock = parseKvBlock(inner, attrs);
      else if (btype === 'callout') parsedBlock = parseCalloutBlock(inner, attrs);
      else if (btype === 'tree') parsedBlock = parseTreeBlock(inner, attrs);
      else {
        parseWarnings.push({
          code: 'W09_UNKNOWN_BLOCK',
          line: openLineNum,
          message: `第 ${openLineNum} 行使用了未识别的积木类型 ":::${btype}"，已降级为纯文本`,
          hint: `合法积木类型：${[...KNOWN_BLOCK_TYPES].join(', ')}`,
        });
        parsedBlock = { type: 'prose', markdown: inner.join('\n') };
      }

      parsedBlock._line = openLineNum;
      if (attrs.span) parsedBlock.span = Math.max(3, Math.min(12, Number(attrs.span) || 12));
      if (attrs.panel) parsedBlock.panel = attrs.panel;
      if (attrs.meta) parsedBlock.meta = attrs.meta;
      blocks.push(parsedBlock);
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
    parseWarnings,
    blocks: blocks.filter((b) => b.type !== 'prose' || b.markdown.length > 0),
  };
}
