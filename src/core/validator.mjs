/**
 * SkyShow Deterministic Pre-Flight Validator (Integrity + Anti-Slop Gate).
 * Runs BEFORE compilation so broken topology, invalid formulas, duplicate ask IDs,
 * or unsafe HTML never reach the viewer.
 */
import { extractExprIdentifiers, safeEvalExpr } from './expr.mjs';

export const VALID_TOPOLOGY_KINDS = new Set([
  'architecture',
  'flow',
  'sequence',
  'state-machine',
  'pipeline',
  'erd',
  'layered',
  'matrix',
  'timeline',
  'mindmap',
]);

function visualLength(str) {
  let len = 0;
  for (const ch of String(str || '')) {
    len += /[\u3000-\u9fff\uff00-\uffef]/.test(ch) ? 2 : 1;
  }
  return len;
}

export function validateIR(ir) {
  const errors = [];
  const warnings = [];

  if (!ir?.meta?.title || !ir.meta.title.trim()) {
    errors.push({ code: 'E01_MISSING_TITLE', message: '缺少作品标题（frontmatter.title 或一级标题）' });
  }
  if (!Array.isArray(ir?.blocks) || ir.blocks.length === 0) {
    errors.push({ code: 'E01_EMPTY_DOC', message: '源稿没有任何有效内容块' });
  }

  const seenAskIds = new Set();
  const checkAsk = (ask, ctx) => {
    if (!ask.id) {
      errors.push({ code: 'E05_EMPTY_ASK_ID', message: `${ctx} 存在未命名决策 ID` });
      return;
    }
    if (seenAskIds.has(ask.id)) {
      errors.push({ code: 'E05_DUP_ASK_ID', message: `决策 ID "${ask.id}" 重复，会导致回传结果冲突` });
    }
    seenAskIds.add(ask.id);
    if (!ask.options || ask.options.length < 2) {
      warnings.push({ code: 'W06_ASK_FEW_OPTIONS', message: `决策 "${ask.id}" 选项少于 2 个` });
    }
  };

  let hasVerdict = false;

  for (const b of ir.blocks || []) {
    // Security gate: disallow raw <script> or javascript: payloads in manuscript
    const serialized = JSON.stringify(b);
    if (/<script[\s>]/i.test(serialized) || /javascript:/i.test(serialized)) {
      errors.push({ code: 'E07_UNSAFE_PAYLOAD', message: `块 "${b.id}" 包含禁用脚本或 javascript: 协议` });
    }

    if (b.type === 'verdict') {
      hasVerdict = true;
      if (!b.lead) warnings.push({ code: 'W02_EMPTY_VERDICT', message: 'verdict 块缺少核心结论 lead' });
    }

    if (b.type === 'topology') {
      if (!VALID_TOPOLOGY_KINDS.has(b.kind)) {
        errors.push({
          code: 'E04_INVALID_TOPOLOGY_KIND',
          message: `拓扑图 "${b.id}" 使用了不支持的类型 "${b.kind}"`,
        });
      }
      const nodeIds = new Set();
      for (const n of b.nodes || []) {
        if (!n.id) {
          errors.push({ code: 'E03_EMPTY_NODE_ID', message: `拓扑图 "${b.id}" 存在空节点 ID` });
          continue;
        }
        if (nodeIds.has(n.id)) {
          errors.push({ code: 'E03_DUP_NODE_ID', message: `拓扑图 "${b.id}" 存在重复节点 ID "${n.id}"` });
        }
        nodeIds.add(n.id);
        if (visualLength(n.label) > 36) {
          warnings.push({ code: 'W03_LONG_NODE_LABEL', message: `节点 "${n.id}" 标签过长，建议压缩至 18 汉字以内防换行拥挤` });
        }
      }
      for (const e of b.edges || []) {
        if (!nodeIds.has(e.from) || !nodeIds.has(e.to)) {
          errors.push({
            code: 'E02_DANGLING_EDGE',
            message: `拓扑图 "${b.id}" 连线 "${e.from} -> ${e.to}" 引用了不存在的节点`,
          });
        }
        if (!e.verb || !e.verb.trim()) {
          warnings.push({
            code: 'W01_EDGE_MISSING_VERB',
            message: `拓扑图 "${b.id}" 连线 "${e.from} -> ${e.to}" 缺少动作动词标签`,
          });
        }
      }
      for (const st of b.steps || []) {
        for (const nid of st.active || []) {
          if (!nodeIds.has(nid)) {
            errors.push({
              code: 'E02_DANGLING_STEP_NODE',
              message: `拓扑图 "${b.id}" 回放步骤 "${st.title}" 引用了不存在的节点 "${nid}"`,
            });
          }
        }
      }
    }

    if (b.type === 'plan') {
      const hasWhat = (b.claims || []).some((c) => c.level === 'what');
      if (!hasWhat) {
        warnings.push({ code: 'W04_PLAN_NO_WHAT', message: `方案树 "${b.id}" 首层缺少 [what] 行为拆解节点` });
      }
      const walk = (claims) => {
        for (const c of claims || []) {
          for (const a of c.asks || []) checkAsk(a, `方案树 "${b.id}"`);
          if (c.children?.length) walk(c.children);
        }
      };
      walk(b.claims);
    }

    if (b.type === 'ask') {
      checkAsk(b, `独立决策 "${b.id}"`);
    }

    if (b.type === 'sandbox') {
      const env = {};
      for (const c of b.controls || []) {
        if (!c.id) {
          errors.push({ code: 'E06_EMPTY_CONTROL', message: `沙盒 "${b.id}" 存在未命名滑块参数` });
          continue;
        }
        env[c.id] = Number.isFinite(c.default) ? c.default : c.min;
      }
      for (const f of b.formulas || []) {
        try {
          const refs = extractExprIdentifiers(f.expr);
          for (const r of refs) {
            if (!(r in env)) {
              errors.push({
                code: 'E06_UNKNOWN_VAR',
                message: `沙盒 "${b.id}" 公式 "${f.id}" 引用了未定义变量 "${r}"`,
              });
            }
          }
          env[f.id] = safeEvalExpr(f.expr, env);
        } catch (err) {
          errors.push({
            code: 'E06_INVALID_FORMULA',
            message: `沙盒 "${b.id}" 公式 "${f.id}" 语法错误: ${err.message}`,
          });
        }
      }
      for (const v of b.verdicts || []) {
        if (v.when && v.when !== 'default') {
          try {
            safeEvalExpr(v.when, env);
          } catch (err) {
            errors.push({
              code: 'E06_INVALID_VERDICT_EXPR',
              message: `沙盒 "${b.id}" 结论条件 "${v.when}" 无效: ${err.message}`,
            });
          }
        }
      }
    }
  }

  if (!hasVerdict && (ir.blocks || []).length >= 3) {
    warnings.push({ code: 'W02_NO_VERDICT', message: '较长作品建议在顶部加入 :::verdict 首屏结论块（结论先行）' });
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats: {
      blockCount: (ir.blocks || []).length,
      askCount: seenAskIds.size,
      mode: ir.style?.mode,
      register: ir.style?.register,
    },
  };
}
