/**
 * SkyShow Single-Truth User Preference & Registry Store.
 * Enforces Zero-Data-Loss Migration Invariance + Atomic Writes.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { syncPluginRulesIfInstalled } from '../plugin/rule-sync.mjs';

export const MODES = ['smart', 'explainer', 'topology', 'plan', 'sandbox', 'deck'];
export const CONCRETE_MODES = ['explainer', 'topology', 'plan', 'sandbox', 'deck'];
export const REGISTERS = ['auto', 'editorial', 'swiss', 'rams', 'daylight', 'roastery', 'atelier', 'press'];
export const CONCRETE_REGISTERS = ['editorial', 'swiss', 'rams', 'daylight', 'roastery', 'atelier', 'press'];
export const LAYOUTS = ['auto', 'monograph', 'broadsheet', 'cockpit'];
export const THEMES = ['light', 'dark', 'system'];
export const RESPOND_MODES = ['bridge_first', 'copy_only'];
export const TRIGGER_POLICIES = ['proactive', 'explicit'];

export const MODE_META = {
  smart: {
    id: 'smart',
    name: '智能匹配（优先学习你的习惯）',
    short: '智能优先',
    desc: '根据内容特征自动择优，同时向你最常用、已钉选的工作方式加权倾斜。',
  },
  explainer: {
    id: 'explainer',
    name: '一页结论讲解',
    short: '结论讲解',
    desc: '首屏直出结论与核心图示，把复杂想法压缩为一页博物馆级图文解读。',
  },
  topology: {
    id: 'topology',
    name: '架构与流程单步回放',
    short: '拓扑回放',
    desc: '10 类交互拓扑图 + 节点可达高亮 + 故障/链路单步回放 + 架构诊断。',
  },
  plan: {
    id: 'plan',
    name: '决策方案树与双向回传',
    short: '方案决策树',
    desc: '按 为什么→做什么→怎么跑→在哪 逐层展开，在页面内选方案、批注并一键回传 AI。',
  },
  sandbox: {
    id: 'sandbox',
    name: '因果互动实验沙盒（2D / 3D）',
    short: '因果沙盒',
    desc: '先分章看懂错法与正解，再亲手拧旋钮调参，实时观察公式推演与 3D 剖面变化。',
  },
  deck: {
    id: 'deck',
    name: '横屏演示幻灯片',
    short: '演示模式',
    desc: '同一份源稿一键以 16:9 精致幻灯片开讲，支持键盘翻页与随时切回阅读长页。',
  },
};

export const REGISTER_META = {
  auto: { id: 'auto', name: '自动按题材切换（推荐）', short: '自动', desc: '思想/方案用东方静奢，工程架构用瑞士网格，仪器诊断用精密仪器。' },
  editorial: { id: 'editorial', name: '东方静奢编辑', short: '东方静奢', desc: '温润宣纸底色 + 精致中文衬线与瑞士留白，克莱因蓝/朱砂微点缀。' },
  swiss: { id: 'swiss', name: '瑞士建筑网格', short: '瑞士网格', desc: '高对比 archival 纸白 + 纯正国际克莱因蓝 + 正交建筑制图比例。' },
  rams: { id: 'rams', name: 'Dieter Rams 精密仪器', short: '精密仪器', desc: '哑光石墨质感 + 实体刻度仪表 + 暖琥珀信号色，高密度零疲劳。' },
  daylight: { id: 'daylight', name: 'Apple 纯净原生', short: '纯净原生', desc: '极净浅灰白面 + 0.5px 光学细线 + 克制现代排印，适合日常轻快工具。' },
  roastery: { id: 'roastery', name: '烘焙工坊 · 暖铜器物', short: '烘焙工坊', desc: '暖羊皮纸底 + 焦糖棕墨 + 烘焙铜点缀，适合咖啡、美食、物理手艺与生活实验。' },
  atelier: { id: 'atelier', name: '产品工作室 · 静谧黛青', short: '产品室', desc: '温润象牙纸 + 沉静黛青，像和顶尖产品总监面对面过原型与拍板。' },
  press: { id: 'press', name: '典藏专刊 · 铅印朱红', short: '典藏专刊', desc: '精装书页米白 + 极深铅墨 + 克制朱红印章，适合协议与硬核工程手册。' },
};

export const LAYOUT_META = {
  auto: { id: 'auto', name: '自动按内容择优', short: '自动骨架', desc: '讲解与方案用社论长卷，复杂架构用瑞士双栏，实验与演示用仪表展台。' },
  monograph: { id: 'monograph', name: '博物社论 · 单栏长卷', short: '社论长卷', desc: '单栏留白纵深叙事：先给核心判断，再逐屏娓娓展开。' },
  broadsheet: { id: 'broadsheet', name: '瑞士双栏 · 左锚右图', short: '瑞士双栏', desc: '左栏粘性锁定结论、指标与目录，右侧首屏直接呈现主交互图。' },
  cockpit: { id: 'cockpit', name: '仪表展台 · 主角前置', short: '仪表展台', desc: '最核心的互动舞台直顶首屏 C 位，顶行紧凑标题与 KPI 仪表单行并列。' },
};

export const DEFAULT_CONFIG = {
  schemaVersion: 1,
  preferredMode: 'smart',
  favoriteMode: 'explainer',
  modePriority: ['explainer', 'topology', 'plan', 'sandbox', 'deck'],
  enabledCapabilities: {
    explainer: true,
    topology: true,
    plan: true,
    sandbox: true,
    scene3d: true,
    deck: true,
    respond: true,
  },
  defaultRegister: 'auto',
  defaultLayout: 'auto',
  modeRegisters: {
    explainer: 'auto',
    topology: 'auto',
    plan: 'auto',
    sandbox: 'auto',
    deck: 'auto',
  },
  tasteNotes: [],
  defaultTheme: 'light',
  respondMode: 'bridge_first',
  triggerPolicy: 'proactive',
  autoOpenBrowser: true,
  autoLearnPriority: true,
  modeUsage: {
    explainer: 0,
    topology: 0,
    plan: 0,
    sandbox: 0,
    deck: 0,
  },
  updatedAt: null,
};

export function getHomeDir() {
  return process.env.SKYSHOW_HOME
    ? path.resolve(process.env.SKYSHOW_HOME)
    : path.join(os.homedir(), '.skyshow');
}

export function ensureHomeDir() {
  const dir = getHomeDir();
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(path.join(dir, 'works'), { recursive: true });
  return dir;
}

export function safeRenameSync(src, dest) {
  let lastErr;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      fs.renameSync(src, dest);
      return;
    } catch (err) {
      lastErr = err;
      if (err && (err.code === 'EPERM' || err.code === 'EBUSY' || err.code === 'EACCES') && attempt < 4) {
        // Windows AV/indexer file-lock brief retry without blocking event loop indefinitely
        try {
          fs.copyFileSync(src, dest);
          fs.rmSync(src, { force: true });
          return;
        } catch (copyErr) {
          lastErr = copyErr;
        }
      } else {
        break;
      }
    }
  }
  throw lastErr;
}

export function atomicWriteJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp.${process.pid}.${crypto.randomBytes(4).toString('hex')}`;
  const payload = JSON.stringify(data, null, 2) + '\n';
  fs.writeFileSync(tmp, payload, 'utf8');
  safeRenameSync(tmp, filePath);
}

/**
 * Migrate any older/partial config without ever dropping unknown custom user fields.
 */
export function migrateConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const merged = {
    ...src,
    ...DEFAULT_CONFIG,
    ...src,
    schemaVersion: 1,
    enabledCapabilities: {
      ...DEFAULT_CONFIG.enabledCapabilities,
      ...(src.enabledCapabilities && typeof src.enabledCapabilities === 'object' ? src.enabledCapabilities : {}),
    },
    modeRegisters: {
      ...DEFAULT_CONFIG.modeRegisters,
      ...(src.modeRegisters && typeof src.modeRegisters === 'object' ? src.modeRegisters : {}),
    },
    tasteNotes: Array.isArray(src.tasteNotes) ? src.tasteNotes : [],
    modeUsage: {
      ...DEFAULT_CONFIG.modeUsage,
      ...(src.modeUsage && typeof src.modeUsage === 'object' ? src.modeUsage : {}),
    },
  };

  if (!MODES.includes(merged.preferredMode)) merged.preferredMode = 'smart';
  if (!CONCRETE_MODES.includes(merged.favoriteMode)) merged.favoriteMode = 'explainer';
  if (!REGISTERS.includes(merged.defaultRegister)) merged.defaultRegister = 'auto';
  if (!LAYOUTS.includes(merged.defaultLayout)) merged.defaultLayout = 'auto';
  if (!THEMES.includes(merged.defaultTheme)) merged.defaultTheme = 'light';
  if (!RESPOND_MODES.includes(merged.respondMode)) merged.respondMode = 'bridge_first';
  if (!TRIGGER_POLICIES.includes(merged.triggerPolicy)) merged.triggerPolicy = 'proactive';

  // Ensure modePriority contains all concrete modes cleanly without duplicates
  const seen = new Set();
  const cleanPrio = [];
  for (const m of Array.isArray(src.modePriority) ? src.modePriority : DEFAULT_CONFIG.modePriority) {
    if (CONCRETE_MODES.includes(m) && !seen.has(m)) {
      seen.add(m);
      cleanPrio.push(m);
    }
  }
  for (const m of CONCRETE_MODES) {
    if (!seen.has(m)) cleanPrio.push(m);
  }
  merged.modePriority = cleanPrio;
  return merged;
}

export function loadConfig() {
  const dir = ensureHomeDir();
  const cfgPath = path.join(dir, 'config.json');
  if (!fs.existsSync(cfgPath)) {
    const initial = { ...DEFAULT_CONFIG, updatedAt: new Date().toISOString() };
    atomicWriteJson(cfgPath, initial);
    return initial;
  }
  try {
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    return migrateConfig(raw);
  } catch {
    // Preserve corrupted file as backup before resetting (Zero-Data-Loss invariant)
    const backup = `${cfgPath}.corrupt.${Date.now()}.bak`;
    try { fs.copyFileSync(cfgPath, backup); } catch {}
    const fresh = { ...DEFAULT_CONFIG, updatedAt: new Date().toISOString() };
    atomicWriteJson(cfgPath, fresh);
    return fresh;
  }
}

export function saveConfig(patch) {
  const current = loadConfig();
  const next = migrateConfig({
    ...current,
    ...patch,
    enabledCapabilities: {
      ...current.enabledCapabilities,
      ...(patch?.enabledCapabilities || {}),
    },
    modeRegisters: {
      ...current.modeRegisters,
      ...(patch?.modeRegisters || {}),
    },
    tasteNotes: Array.isArray(patch?.tasteNotes) ? patch.tasteNotes : current.tasteNotes,
    modeUsage: {
      ...current.modeUsage,
      ...(patch?.modeUsage || {}),
    },
    updatedAt: new Date().toISOString(),
  });
  // If user picked a concrete preferredMode, also promote it to favoriteMode & top of priority
  if (patch?.preferredMode && CONCRETE_MODES.includes(patch.preferredMode)) {
    next.favoriteMode = patch.preferredMode;
    next.modePriority = [
      patch.preferredMode,
      ...next.modePriority.filter((m) => m !== patch.preferredMode),
    ];
  }
  const cfgPath = path.join(ensureHomeDir(), 'config.json');
  atomicWriteJson(cfgPath, next);
  if (patch && 'triggerPolicy' in patch) {
    syncPluginRulesIfInstalled(next.triggerPolicy);
  }
  return next;
}

export function saveWorkDraftState(workId, draftState) {
  const safeId = String(workId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) return null;
  const dir = path.join(ensureHomeDir(), 'drafts');
  const filePath = path.join(dir, `${safeId}.json`);
  const payload = {
    workId: safeId,
    updatedAt: new Date().toISOString(),
    decisions: draftState?.decisions || {},
    notes: draftState?.notes || {},
    comments: Array.isArray(draftState?.comments) ? draftState.comments : [],
    schemaEdits: draftState?.schemaEdits || {},
    sandboxSnapshots: draftState?.sandboxSnapshots && typeof draftState.sandboxSnapshots === 'object' ? draftState.sandboxSnapshots : {},
  };
  atomicWriteJson(filePath, payload);
  return payload;
}

export function loadWorkDraftState(workId) {
  const safeId = String(workId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) return null;
  const filePath = path.join(ensureHomeDir(), 'drafts', `${safeId}.json`);
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

export function recordModeUsage(mode) {
  if (!CONCRETE_MODES.includes(mode)) return loadConfig();
  const cfg = loadConfig();
  if (!cfg.autoLearnPriority) return cfg;
  const nextUsage = { ...cfg.modeUsage, [mode]: (cfg.modeUsage[mode] || 0) + 1 };
  // Re-rank learned favorite only if preferredMode is 'smart' and usage leads clearly
  let favoriteMode = cfg.favoriteMode;
  if (cfg.preferredMode === 'smart') {
    const ranked = [...CONCRETE_MODES].sort((a, b) => (nextUsage[b] || 0) - (nextUsage[a] || 0));
    if ((nextUsage[ranked[0]] || 0) >= 2) {
      favoriteMode = ranked[0];
    }
  }
  return saveConfig({ modeUsage: nextUsage, favoriteMode });
}

export function addTasteNote(text, scope = 'global') {
  const clean = String(text || '').trim();
  if (!clean) return loadConfig();
  const cfg = loadConfig();
  const note = {
    id: `taste_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
    scope: CONCRETE_MODES.includes(scope) || scope === 'global' ? scope : 'global',
    text: clean,
    addedAt: new Date().toISOString(),
  };
  const nextNotes = [note, ...(cfg.tasteNotes || []).filter((n) => n.text !== clean)].slice(0, 40);
  return saveConfig({ tasteNotes: nextNotes });
}

export function removeTasteNote(noteId) {
  const cfg = loadConfig();
  return saveConfig({ tasteNotes: (cfg.tasteNotes || []).filter((n) => n.id !== noteId) });
}

/**
 * Resolve effective mode, register, and theme combining:
 * 1) Explicit document frontmatter (unless 'auto')
 * 2) User's pinned/preferred workflow & scoped modeRegisters in ~/.skyshow/config.json
 * 3) Document content signals (which blocks actually appear)
 * 4) Visual Ledger anti-repetition rotation (only when auto)
 */
export function resolveEffectiveStyle(frontmatter = {}, blocks = [], config = null, recentLedger = null) {
  const cfg = config || loadConfig();
  const enabled = cfg.enabledCapabilities || DEFAULT_CONFIG.enabledCapabilities;

  const hasPlan = blocks.some((b) => b.type === 'plan');
  const hasSandbox = blocks.some((b) => b.type === 'sandbox' || b.type === 'scene3d');
  const hasTopology = blocks.some((b) => b.type === 'topology');
  const explicitMode = frontmatter.mode && frontmatter.mode !== 'auto' ? frontmatter.mode : null;

  let mode = explicitMode;
  let modeReason = explicitMode ? '源稿显式指定模式' : '';

  if (!mode) {
    if (cfg.preferredMode !== 'smart' && enabled[cfg.preferredMode] !== false) {
      mode = cfg.preferredMode;
      modeReason = `遵循用户首选工作方式「${MODE_META[mode]?.short || mode}」`;
    } else {
      const candidates = [];
      if (hasSandbox && enabled.sandbox) candidates.push('sandbox');
      if (hasPlan && enabled.plan) candidates.push('plan');
      if (hasTopology && enabled.topology) candidates.push('topology');
      if (candidates.length === 0) candidates.push('explainer');

      if (candidates.includes(cfg.favoriteMode)) {
        mode = cfg.favoriteMode;
        modeReason = `智能匹配且命中你的偏好模式「${MODE_META[mode]?.short}」`;
      } else {
        candidates.sort((a, b) => cfg.modePriority.indexOf(a) - cfg.modePriority.indexOf(b));
        mode = candidates[0];
        modeReason = `按内容结构与你的优先级自动选择「${MODE_META[mode]?.short}」`;
      }
    }
  }

  // Register resolution: frontmatter -> scoped modeRegisters[mode] -> global defaultRegister -> auto + ledger rotation
  let register = frontmatter.register && frontmatter.register !== 'auto' ? frontmatter.register : null;
  let ledgerRotated = false;
  if (!register) {
    const scoped = cfg.modeRegisters?.[mode];
    if (scoped && scoped !== 'auto' && CONCRETE_REGISTERS.includes(scoped)) {
      register = scoped;
    } else if (cfg.defaultRegister && cfg.defaultRegister !== 'auto') {
      register = cfg.defaultRegister;
    } else {
      const baseAuto =
        mode === 'topology'
          ? 'swiss'
          : mode === 'plan'
          ? 'atelier'
          : mode === 'sandbox'
          ? 'roastery'
          : mode === 'deck'
          ? 'rams'
          : 'editorial';
      if (Array.isArray(recentLedger) && recentLedger.length >= 2) {
        const lastTwoSame = recentLedger.slice(0, 2).every((r) => r.register === baseAuto);
        if (lastTwoSame) {
          const rotMap = {
            editorial: 'swiss',
            swiss: 'press',
            rams: 'editorial',
            daylight: 'atelier',
            roastery: 'editorial',
            atelier: 'daylight',
            press: 'swiss',
          };
          register = rotMap[baseAuto] || baseAuto;
          ledgerRotated = register !== baseAuto;
        } else {
          register = baseAuto;
        }
      } else {
        register = baseAuto;
      }
    }
  }
  if (!CONCRETE_REGISTERS.includes(register)) register = 'editorial';

  // Theme resolution (Default Light paper, Rams defaults to matte dark unless overridden)
  let theme = frontmatter.theme && frontmatter.theme !== 'auto' ? frontmatter.theme : null;
  if (!theme) {
    if (cfg.defaultTheme === 'dark') theme = 'dark';
    else if (cfg.defaultTheme === 'light') theme = 'light';
    else theme = register === 'rams' ? 'dark' : 'light';
  }
  if (!['light', 'dark'].includes(theme)) theme = 'light';

  // Layout skeleton resolution: frontmatter -> global defaultLayout -> topic-coupled default
  let layout = frontmatter.layout && frontmatter.layout !== 'auto' ? frontmatter.layout : null;
  if (!layout) {
    if (cfg.defaultLayout && cfg.defaultLayout !== 'auto') {
      layout = cfg.defaultLayout;
    } else if (mode === 'topology') {
      layout = 'broadsheet';
    } else if (mode === 'sandbox') {
      layout = 'monograph';
    } else {
      layout = 'monograph';
    }
  }
  if (!['monograph', 'broadsheet', 'cockpit'].includes(layout)) layout = 'monograph';

  return {
    mode,
    modeReason,
    register,
    layout,
    ledgerRotated,
    theme,
    initialView: mode === 'deck' ? 'deck' : 'read',
    respondMode: cfg.respondMode || 'bridge_first',
    enabledCapabilities: enabled,
  };
}

// --- Works Library & Feedback Queue (Single Truth for Studio & MCP) ---

export function listWorks() {
  const file = path.join(ensureHomeDir(), 'works.json');
  if (!fs.existsSync(file)) return [];
  try {
    const arr = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function registerWork(entry) {
  const file = path.join(ensureHomeDir(), 'works.json');
  const list = listWorks().filter((w) => w.id !== entry.id);
  const record = {
    ...entry,
    updatedAt: new Date().toISOString(),
  };
  list.unshift(record);
  atomicWriteJson(file, list.slice(0, 200));
  return record;
}

export function deleteWork(workId) {
  const safeId = String(workId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) return { ok: false, works: listWorks() };
  const file = path.join(ensureHomeDir(), 'works.json');
  const prev = listWorks();
  const next = prev.filter((w) => w.id !== safeId);
  atomicWriteJson(file, next);
  try {
    fs.rmSync(path.join(ensureHomeDir(), 'drafts', `${safeId}.json`), { force: true });
  } catch {}
  return { ok: next.length < prev.length, works: next };
}

export function listFeedback(workId = null) {
  const file = path.join(ensureHomeDir(), 'feedback.json');
  if (!fs.existsSync(file)) return [];
  try {
    const arr = JSON.parse(fs.readFileSync(file, 'utf8'));
    const list = Array.isArray(arr) ? arr : [];
    return workId ? list.filter((f) => f.workId === workId) : list;
  } catch {
    return [];
  }
}

export function appendFeedback(payload) {
  const file = path.join(ensureHomeDir(), 'feedback.json');
  const list = listFeedback();
  const record = {
    id: `fb_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    receivedAt: new Date().toISOString(),
    ...payload,
  };
  list.unshift(record);
  atomicWriteJson(file, list.slice(0, 300));
  return record;
}
