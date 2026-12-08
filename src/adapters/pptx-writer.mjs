/**
 * Zero-Dependency Standards-Compliant Editable .pptx (OOXML) Generator.
 * Pure Node.js + built-in node:zlib — 0 npm deps, 0 extra LLM tokens, <15ms compile!
 * Opens cleanly in Keynote, PowerPoint, and Google Slides with editable text shapes.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Standard IEEE 802.3 CRC-32 table
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[i] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(entries) {
  const localChunks = [];
  const centralChunks = [];
  let offset = 0;

  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const rawBuf = Buffer.isBuffer(data) ? data : Buffer.from(String(data), 'utf8');
    const compBuf = zlib.deflateRawSync(rawBuf);
    const crc = crc32(rawBuf);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8
    local.writeUInt16LE(8, 8);      // Deflate
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compBuf.length, 18);
    local.writeUInt32LE(rawBuf.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    localChunks.push(local, nameBuf, compBuf);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compBuf.length, 20);
    central.writeUInt32LE(rawBuf.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centralChunks.push(central, nameBuf);

    offset += local.length + nameBuf.length + compBuf.length;
  }

  const centralBuf = Buffer.concat(centralChunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, centralBuf, eocd]);
}

function escXml(s) {
  return String(s ?? '')
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const PALETTES = {
  'editorial-light': { bg: 'F7F5F0', surface: 'EFECE4', ink: '171614', muted: '6B665D', accent: '1E3BA5' },
  'editorial-dark': { bg: '121110', surface: '1B1917', ink: 'EDE8DF', muted: '968F84', accent: '7EA3FF' },
  'swiss-light': { bg: 'FAFAF8', surface: 'F2F2EE', ink: '0A0A0C', muted: '5C5E66', accent: '002FA7' },
  'swiss-dark': { bg: '0D0F13', surface: '14171D', ink: 'F1F3F6', muted: '8C93A1', accent: '6B99FF' },
  'rams-light': { bg: 'EEEEEA', surface: 'E4E4DE', ink: '16181B', muted: '636870', accent: 'B86214' },
  'rams-dark': { bg: '0E1013', surface: '15181D', ink: 'ECEEF1', muted: '88909B', accent: 'E08A2E' },
  'daylight-light': { bg: 'F5F5F7', surface: 'FFFFFF', ink: '1D1D1F', muted: '6E6E73', accent: '0066CC' },
  'daylight-dark': { bg: '111113', surface: '1B1B1F', ink: 'F5F5F7', muted: '8E8E93', accent: '54A3FF' },
  'roastery-light': { bg: 'F7F3EB', surface: 'EFE8DC', ink: '221813', muted: '766357', accent: 'B5531A' },
  'roastery-dark': { bg: '14100E', surface: '1D1714', ink: 'F2E8DC', muted: '9A8879', accent: 'E48B4E' },
  'atelier-light': { bg: 'F6F6F2', surface: 'ECECE5', ink: '191B1A', muted: '646B67', accent: '1A5C61' },
  'atelier-dark': { bg: '101414', surface: '171D1D', ink: 'EAF0EE', muted: '889993', accent: '56B8BD' },
  'press-light': { bg: 'F7F6F1', surface: 'EEEDE6', ink: '121316', muted: '5E616B', accent: 'B83025' },
  'press-dark': { bg: '111215', surface: '191B20', ink: 'F1F0EC', muted: '8E9099', accent: 'EC6A5E' },
};

function makeTextBox(id, x, y, cx, cy, paragraphs, fillHex = null, borderHex = null, fontLatin = 'Segoe UI') {
  const fillXml = fillHex
    ? `<a:solidFill><a:srgbClr val="${fillHex}"/></a:solidFill>`
    : '<a:noFill/>';
  const lnXml = borderHex
    ? `<a:ln w="12700"><a:solidFill><a:srgbClr val="${borderHex}"/></a:solidFill></a:ln>`
    : '<a:ln><a:noFill/></a:ln>';
  const pXml = paragraphs
    .map(
      (p) => `<a:p><a:pPr marL="${p.indent || 0}" algn="${p.align || 'l'}"/><a:r><a:rPr lang="zh-CN" sz="${p.sz || 1650}" b="${p.bold ? '1' : '0'}" dirty="0"><a:solidFill><a:srgbClr val="${p.color}"/></a:solidFill><a:latin typeface="${p.mono ? 'Consolas' : fontLatin}"/><a:ea typeface="PingFang SC"/></a:rPr><a:t>${escXml(p.text)}</a:t></a:r></a:p>`
    )
    .join('');
  return `<p:sp>
    <p:nvSpPr><p:cNvPr id="${id}" name="Shape ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
    <p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 4000"/></a:avLst></a:prstGeom>${fillXml}${lnXml}</p:spPr>
    <p:txBody><a:bodyPr wrap="square" lIns="114300" tIns="68580" rIns="114300" bIns="68580" anchor="${paragraphs.length === 1 ? 'ctr' : 't'}"/><a:lstStyle/>${pXml}</p:txBody>
  </p:sp>`;
}

function makeNativeTable(id, x, y, cx, cy, columns, rows, pal) {
  const cols = Math.max(1, columns.length);
  const colW = Math.floor(cx / cols);
  const gridCols = Array.from({ length: cols }, () => `<a:gridCol w="${colW}"/>`).join('');
  const allRows = [columns, ...rows.slice(0, 7)];
  const rowH = Math.min(460000, Math.floor(cy / Math.max(1, allRows.length)));
  const trXml = allRows
    .map((cells, ri) => {
      const isHead = ri === 0;
      const bg = isHead ? pal.accent : (ri % 2 === 1 ? pal.surface : pal.bg);
      const fg = isHead ? 'FFFFFF' : pal.ink;
      const tcXml = Array.from({ length: cols }, (_, ci) => {
        const txt = escXml(cells[ci] ?? '');
        return `<a:tc><a:txBody><a:bodyPr lIns="91440" rIns="91440" tIns="45720" bIns="45720" anchor="ctr"/><a:lstStyle/><a:p><a:r><a:rPr lang="zh-CN" sz="${isHead ? 1350 : 1250}" b="${isHead ? '1' : '0'}" dirty="0"><a:solidFill><a:srgbClr val="${fg}"/></a:solidFill><a:latin typeface="Segoe UI"/><a:ea typeface="PingFang SC"/></a:rPr><a:t>${txt}</a:t></a:r></a:p></a:txBody><a:tcPr><a:solidFill><a:srgbClr val="${bg}"/></a:solidFill></a:tcPr></a:tc>`;
      }).join('');
      return `<a:tr h="${rowH}">${tcXml}</a:tr>`;
    })
    .join('');
  return `<p:graphicFrame>
    <p:nvGraphicFramePr><p:cNvPr id="${id}" name="Table ${id}"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>
    <p:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${rowH * allRows.length}"/></p:xfrm>
    <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="1" bandRow="1"/><a:tblGrid>${gridCols}</a:tblGrid>${trXml}</a:tbl></a:graphicData></a:graphic>
  </p:graphicFrame>`;
}

function makeAccentBar(id, x, y, cx, cy, colorHex) {
  return `<p:sp>
    <p:nvSpPr><p:cNvPr id="${id}" name="Bar ${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
    <p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="${colorHex}"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr>
  </p:sp>`;
}

function buildSlideXml(slideData, slideIdx, totalSlides, pal) {
  const shapes = [];
  let sid = 2;
  // Architectural top-left accent bar
  shapes.push(makeAccentBar(sid++, 762000, 480000, 420000, 42000, pal.accent));
  // Slide Title
  shapes.push(
    makeTextBox(sid++, 762000, 580000, 10668000, 760000, [
      { text: slideData.title || '', sz: slideIdx === 0 ? 3400 : 2500, bold: true, color: pal.ink },
    ])
  );
  if (slideData.subtitle) {
    shapes.push(
      makeTextBox(sid++, 762000, slideIdx === 0 ? 1620000 : 1340000, 10668000, 520000, [
        { text: slideData.subtitle, sz: 1500, color: pal.muted },
      ])
    );
  }

  const bodyY = slideIdx === 0 ? 2500000 : 2020000;

  // 1. Native PowerPoint <a:tbl> for compare / kv tables!
  if (slideData.table && slideData.table.columns?.length) {
    shapes.push(makeNativeTable(sid++, 762000, bodyY, 10668000, 3900000, slideData.table.columns, slideData.table.rows || [], pal));
  }
  // 2. Native PowerPoint Vector Architecture Boxes + Connectors for topologies!
  else if (slideData.nodes?.length) {
    const nodes = slideData.nodes.slice(0, 8);
    const cols = Math.min(4, Math.max(2, Math.ceil(nodes.length / 2)));
    const boxW = Math.floor((10668000 - (cols - 1) * 260000) / cols);
    const boxH = 920000;
    nodes.forEach((n, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const nx = 762000 + c * (boxW + 260000);
      const ny = bodyY + r * (boxH + 340000);
      const border = n.role === 'store' || n.role === 'entry' ? pal.accent : pal.muted;
      shapes.push(
        makeTextBox(sid++, nx, ny, boxW, boxH, [
          { text: n.label || n.id, sz: 1400, bold: true, color: pal.ink, align: 'ctr' },
          ...(n.group || n.badge ? [{ text: `${n.group || ''}${n.badge ? ` · ${n.badge}` : ''}`, sz: 1050, color: pal.muted, align: 'ctr' }] : []),
        ], pal.surface, border)
      );
      if (c < cols - 1 && idx + 1 < nodes.length) {
        shapes.push(makeAccentBar(sid++, nx + boxW + 40000, ny + Math.floor(boxH / 2) - 14000, 180000, 28000, pal.accent));
      }
    });
    if (slideData.bullets?.length) {
      const noteY = bodyY + Math.ceil(nodes.length / cols) * (boxH + 340000) + 60000;
      const paras = slideData.bullets.slice(0, 3).map((l) => ({ text: `•  ${l}`, sz: 1300, color: pal.muted }));
      shapes.push(makeTextBox(sid++, 762000, Math.min(5100000, noteY), 10668000, 1000000, paras));
    }
  }
  // 3. Native PowerPoint Visual Proportional Bar Chart Shapes!
  else if (slideData.bars?.length) {
    const items = slideData.bars.slice(0, 7);
    const maxV = Math.max(1, ...items.map((x) => Math.abs(x.value || 0)));
    const rowH = 520000;
    items.forEach((item, idx) => {
      const ry = bodyY + idx * rowH;
      const barW = Math.max(240000, Math.round((Math.abs(item.value || 0) / maxV) * 6200000));
      shapes.push(makeTextBox(sid++, 762000, ry, 2800000, 400000, [{ text: item.label || '', sz: 1350, bold: true, color: pal.ink }]));
      shapes.push(makeAccentBar(sid++, 3660000, ry + 85000, barW, 230000, pal.accent));
      shapes.push(makeTextBox(sid++, 3660000 + barW + 100000, ry, 1800000, 400000, [{ text: `${item.display || item.value}${item.unit || ''}`, sz: 1300, color: pal.muted }]));
    });
  }
  // 4. Native Monospace Code Card!
  else if (slideData.code) {
    const codeLines = String(slideData.code).split('\n').slice(0, 14).map((l) => ({
      text: l.slice(0, 86),
      sz: 1200,
      color: pal.ink,
      mono: true,
    }));
    shapes.push(makeTextBox(sid++, 762000, bodyY, 10668000, 3950000, codeLines, pal.surface, pal.muted));
  }
  // 5. Standard Executive Bullet Panel
  else if (slideData.bullets?.length) {
    const paras = slideData.bullets.slice(0, 9).map((line) => ({
      text: `•  ${line}`,
      sz: 1550,
      color: pal.ink,
    }));
    shapes.push(makeTextBox(sid++, 762000, bodyY, 10668000, 3900000, paras, pal.surface));
  }
  // Subtle page number
  shapes.push(
    makeTextBox(sid++, 10200000, 6220000, 1230000, 360000, [
      { text: `${slideIdx + 1} / ${totalSlides}`, sz: 1100, color: pal.muted, align: 'r' },
    ])
  );

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:bg><p:bgPr><a:solidFill><a:srgbClr val="${pal.bg}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      ${shapes.join('\n      ')}
    </p:spTree>
  </p:cSld>
  <p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>
</p:sld>`;
}

function irToSlideModels(ir) {
  const slides = [
    {
      title: ir.meta.title,
      subtitle: ir.meta.subtitle || '',
      bullets: ir.meta.tags?.length ? [`主题标签：${ir.meta.tags.join(' · ')}`] : [],
    },
  ];

  for (const b of ir.blocks || []) {
    if (b.type === 'verdict') {
      slides.push({
        title: '核心结论',
        subtitle: b.highlight || '',
        bullets: [b.lead, ...(b.takeaways || [])].filter(Boolean),
      });
    } else if (b.type === 'metrics') {
      slides.push({
        title: '关键量化指标',
        subtitle: '',
        table: {
          columns: ['指标', '数值', '说明'],
          rows: (b.items || []).map((m) => [m.label, String(m.value), m.note || '']),
        },
      });
    } else if (b.type === 'topology') {
      slides.push({
        title: b.title || '架构与流程拓扑',
        subtitle: b.caption || `${b.kind} · ${(b.nodes || []).length} 个节点 / ${(b.edges || []).length} 条连线`,
        nodes: b.nodes || [],
        bullets: [
          ...(b.diagnosis || []).map((d) => `${d.title}：${d.detail}`),
          ...(b.steps || []).slice(0, 3).map((s, i) => `步骤 ${i + 1} · ${s.title}`),
        ],
      });
    } else if (b.type === 'chart') {
      if ((b.bars || []).length) {
        slides.push({ title: b.title || '机制与数据图', subtitle: b.caption || '', bars: b.bars });
      } else {
        const rows = (b.series || []).map((s) => {
          const pts = s.points || [];
          const ys = pts.map((p) => p[1]);
          const minY = ys.length ? Math.min(...ys) : 0;
          const maxY = ys.length ? Math.max(...ys) : 0;
          return [s.label, `${pts.length} 采样点`, `${minY}${b.yUnit || ''} → ${maxY}${b.yUnit || ''}`];
        });
        slides.push({
          title: b.title || '趋势曲线摘要',
          subtitle: b.caption || (b.zoneLabel ? `目标区间：${b.zoneLabel}` : ''),
          table: { columns: ['曲线序列', '采样数', '数值区间'], rows },
        });
      }
    } else if (b.type === 'cases') {
      slides.push({
        title: b.title || '典型场景对照',
        subtitle: b.caption || '',
        table: {
          columns: ['场景', '关键指标', '体感与处置建议'],
          rows: (b.items || []).map((c) => [c.title, c.metric || '', `${c.symptom || ''}${c.action ? ` → ${c.action}` : ''}`]),
        },
      });
    } else if (b.type === 'sandbox') {
      slides.push({
        title: b.title || '因果互动实验室',
        subtitle: b.question || '',
        bullets: [
          ...(b.controls || []).map((c) => `参数 · ${c.label}：${c.min}–${c.max}${c.unit || ''}（默认 ${c.default}${c.unit || ''}）`),
          ...(b.chapters || []).map((ch) => `场景 · ${ch.title}：${ch.note || ''}`),
        ],
      });
    } else if (b.type === 'scene3d') {
      slides.push({
        title: b.title || '3D 结构剖面',
        subtitle: b.caption || `3D 视图预设：${b.preset}`,
        bullets: (b.layers || []).length
          ? b.layers.map((l) => `${l.label || l.name}（${l.shape || l.role || '层'}）${l.detail ? `：${l.detail}` : ''}`)
          : [`交互式 3D 剖面模型 (${b.preset})，可在离线 HTML 或 Antigravity 侧边栏拖拽旋转查看。`],
      });
    } else if (b.type === 'plan') {
      const bullets = [];
      const walk = (claims, prefix = '') => {
        for (const c of claims || []) {
          bullets.push(`${prefix}${c.text}`);
          if (c.children?.length && bullets.length < 9) walk(c.children, prefix + '  ');
        }
      };
      walk(b.claims);
      slides.push({ title: b.title || '实施方案树', subtitle: b.why || '', bullets });
    } else if (b.type === 'mockup') {
      slides.push({
        title: b.title || '界面交互原型',
        subtitle: b.caption || b.windowTitle || '',
        bullets: (b.states || []).map((s) => `${s.tab}：${s.headline || s.body || ''}`),
      });
    } else if (b.type === 'compare') {
      slides.push({
        title: b.title || '核心对比',
        subtitle: b.caption || '',
        table: { columns: b.columns || [], rows: b.rows || [] },
      });
    } else if (b.type === 'steps') {
      slides.push({
        title: b.title || '演进路径',
        subtitle: b.caption || '',
        bullets: (b.items || []).map((it, i) => `${i + 1}. ${it.title}${it.detail ? `：${it.detail}` : ''}`),
      });
    } else if (b.type === 'ask') {
      slides.push({
        title: b.title || '待拍板决策',
        subtitle: '请在交互 HTML 页面或 Antigravity 侧边栏点选后一键回传',
        bullets: b.options || [],
      });
    } else if (b.type === 'code') {
      slides.push({
        title: b.title || `代码片段 (${b.lang || 'text'})`,
        subtitle: b.ref || '',
        code: b.content || '',
      });
    } else if (b.type === 'kv') {
      slides.push({
        title: b.title || '核心规格参数',
        subtitle: b.caption || '',
        table: {
          columns: ['参数', '值', '说明'],
          rows: (b.items || []).map((it) => [it.key, String(it.value), it.note || '']),
        },
      });
    } else if (b.type === 'callout') {
      slides.push({
        title: b.title || '关键提示',
        subtitle: '',
        bullets: String(b.markdown || '').split('\n').map((s) => s.trim()).filter(Boolean),
      });
    } else if (b.type === 'prose') {
      const paras = String(b.markdown || '').split('\n').map((s) => s.replace(/^#+\s*/, '').trim()).filter(Boolean);
      if (paras.length) {
        slides.push({ title: paras[0].slice(0, 32), subtitle: '', bullets: paras.slice(1, 9) });
      }
    } else if (b.type === 'tree') {
      slides.push({
        title: b.title || '目录结构',
        subtitle: b.caption || '',
        bullets: (b.items || []).map((it) => `${'  '.repeat(it.depth || 0)}${it.name}${it.note ? ` — ${it.note}` : ''}`),
      });
    }
  }
  return slides;
}

export function exportEditablePptx(ir, outPptxPath) {
  const palKey = `${ir.style?.register || 'editorial'}-${ir.style?.theme || 'light'}`;
  const pal = PALETTES[palKey] || PALETTES['editorial-light'];
  const slides = irToSlideModels(ir);

  const slideOverrides = slides
    .map(
      (_, i) =>
        `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    )
    .join('\n  ');

  const sldIdList = slides
    .map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`)
    .join('\n    ');

  const presRels = slides
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`
    )
    .join('\n  ');

  const entries = [
    {
      name: '[Content_Types].xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
  ${slideOverrides}
</Types>`,
    },
    {
      name: '_rels/.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`,
    },
    {
      name: 'ppt/presentation.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>
    ${sldIdList}
  </p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`,
    },
    {
      name: 'ppt/_rels/presentation.xml.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  ${presRels}
</Relationships>`,
    },
    {
      name: 'ppt/slideMasters/slideMaster1.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`,
    },
    {
      name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`,
    },
    {
      name: 'ppt/slideLayouts/slideLayout1.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
</p:sldLayout>`,
    },
    {
      name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`,
    },
    {
      name: 'ppt/theme/theme1.xml',
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="SkyShow">
  <a:themeElements>
    <a:clrScheme name="SkyShow">
      <a:dk1><a:srgbClr val="${pal.ink}"/></a:dk1><a:lt1><a:srgbClr val="${pal.bg}"/></a:lt1>
      <a:dk2><a:srgbClr val="${pal.muted}"/></a:dk2><a:lt2><a:srgbClr val="${pal.surface}"/></a:lt2>
      <a:accent1><a:srgbClr val="${pal.accent}"/></a:accent1><a:accent2><a:srgbClr val="1F6F54"/></a:accent2>
      <a:accent3><a:srgbClr val="A66318"/></a:accent3><a:accent4><a:srgbClr val="B53D29"/></a:accent4>
      <a:accent5><a:srgbClr val="5C5E66"/></a:accent5><a:accent6><a:srgbClr val="0066CC"/></a:accent6>
      <a:hlink><a:srgbClr val="${pal.accent}"/></a:hlink><a:folHlink><a:srgbClr val="${pal.muted}"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="SkyShow"><a:majorFont><a:latin typeface="Helvetica Neue"/><a:ea typeface="PingFang SC"/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Helvetica Neue"/><a:ea typeface="PingFang SC"/><a:cs typeface=""/></a:minorFont></a:fontScheme>
    <a:fmtScheme name="SkyShow"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme>
  </a:themeElements>
</a:theme>`,
    },
  ];

  slides.forEach((s, i) => {
    entries.push({ name: `ppt/slides/slide${i + 1}.xml`, data: buildSlideXml(s, i, slides.length, pal) });
    entries.push({
      name: `ppt/slides/_rels/slide${i + 1}.xml.rels`,
      data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`,
    });
  });

  const zip = buildZipBuffer(entries);
  const abs = path.resolve(outPptxPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, zip);
  return { ok: true, outputPath: abs, slideCount: slides.length, bytes: zip.length };
}
