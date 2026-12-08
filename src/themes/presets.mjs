/**
 * Single Canonical Visual Preset & Swatch Registry.
 * Shared across compiler.mjs, studio/server.mjs, and mcp-app/shell.js
 * so swatches, accents, and skeleton directions NEVER drift apart.
 */

export const REGISTER_ACCENT = {
  auto: '#1E3BA5',
  editorial: '#1E3BA5',
  swiss: '#002FA7',
  rams: '#D97724',
  daylight: '#0066CC',
  roastery: '#B5531A',
  atelier: '#0F766E',
  press: '#B4382A',
};

export const SWATCH_DEFS = [
  { id: 'auto', name: '自动按题材', bg: 'linear-gradient(135deg,#FBF5EC 0%,#FBF5EC 50%,#F6F8FA 50%,#F6F8FA 100%)', ink: '#171614', accent: '#1E3BA5' },
  { id: 'roastery', name: '烘焙工坊', bg: '#FBF5EC', ink: '#2B1D13', accent: '#B5531A' },
  { id: 'atelier', name: '产品室', bg: '#F5F7F6', ink: '#142322', accent: '#0F766E' },
  { id: 'press', name: '典藏专刊', bg: '#FAF8F4', ink: '#18181A', accent: '#B4382A' },
  { id: 'swiss', name: '瑞士蓝图', bg: '#F8F9FA', ink: '#0E1116', accent: '#002FA7' },
  { id: 'editorial', name: '东方静奢', bg: '#F7F5F0', ink: '#171614', accent: '#1E3BA5' },
  { id: 'rams', name: '精密仪器', bg: '#1B1C1E', ink: '#EDEDEC', accent: '#E88B38' },
  { id: 'daylight', name: '纯净原生', bg: '#FBFBFD', ink: '#1D1D1F', accent: '#0066CC' },
];

export const CONCRETE_SWATCH_DEFS = SWATCH_DEFS.filter((s) => s.id !== 'auto');

export const LAYOUT_DIRECTIONS = [
  { layout: 'monograph', short: '社论长卷', desc: '单栏留白纵深叙事', defaultReg: 'editorial', defaultTheme: 'light' },
  { layout: 'broadsheet', short: '瑞士双栏', desc: '左锚目录 · 右侧主图', defaultReg: 'swiss', defaultTheme: 'light' },
  { layout: 'cockpit', short: '仪表展台', desc: '互动主角直顶首屏', defaultReg: 'rams', defaultTheme: 'dark' },
];
