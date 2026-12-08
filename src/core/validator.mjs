/**
 * SkyShow Deterministic Pre-Flight Validator (Integrity + Anti-Slop + Actionable Fix Hints).
 * Runs BEFORE compilation so broken topology, invalid formulas, duplicate ask IDs,
 * or unsafe HTML/XSS payloads never reach the viewer.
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

const VALID_CHART_KINDS = new Set(['curve', 'bars', 'phases', 'waterfall']);
const VALID_MOCKUP_FRAMES = new Set(['card', 'composer', 'terminal']);

const UNSAFE_HTML_RE =
  /<(?:script|iframe|object|embed|svg|math)[\s>/]|javascript:|data\s*:\s*text\/html|srcdoc\s*=|<[^>]+\s+on[a-z]+\s*=/i;

function visualLength(str) {
  let len = 0;
  for (const ch of String(str || '')) {
    len += /[\u3000-\u9fff\uff00-\uffef]/.test(ch) ? 2 : 1;
  }
  return len;
}

export function validateIR(ir) {
  const errors = [];
  const warnings = [...(ir?.parseWarnings || [])];

  if (!ir?.meta?.title || !ir.meta.title.trim()) {
    errors.push({
      code: 'E01_MISSING_TITLE',
      message: '缺少作品标题（frontmatter.title 或一级标题）',
      hint: '在文件顶部 frontmatter 中加入 `title: 作品标题`，或首行使用 `# 标题`。',
    });
  }
  if (!Array.isArray(ir?.blocks) || ir.blocks.length === 0) {
    errors.push({
      code: 'E01_EMPTY_DOC',
      message: '源稿没有任何有效内容块',
      hint: '至少添加一个 :::verdict、:::topology、:::plan、:::sandbox 或正文段。',
    });
  }

  // Security gate on frontmatter / meta as well as blocks
  const metaSerialized = JSON.stringify(ir?.meta || {});
  if (UNSAFE_HTML_RE.test(metaSerialized)) {
    errors.push({
      code: 'E07_UNSAFE_PAYLOAD',
      message: 'frontmatter 包含禁用 HTML/脚本或事件处理器载荷',
      hint: '移除 <script>/<iframe>/on*= 事件属性或 javascript: 协议，只保留纯文本与 Markdown。',
    });
  }

  const seenAskIds = new Set();
  const checkAsk = (ask, ctx, line) => {
    if (!ask.id) {
      errors.push({
        code: 'E05_EMPTY_ASK_ID',
        line,
        message: `${ctx} 存在未命名决策 ID`,
        hint: '格式：ask: q1 | 问题描述？ | options: 方案A ; 方案B | default: 0',
      });
      return;
    }
    if (seenAskIds.has(ask.id)) {
      errors.push({
        code: 'E05_DUP_ASK_ID',
        line,
        message: `决策 ID "${ask.id}" 重复，会导致回传结果冲突`,
        hint: `请为第二个 "${ask.id}" 改用唯一 ID（例如 ${ask.id}_2）。`,
      });
    }
    seenAskIds.add(ask.id);
    if (!ask.options || ask.options.length < 2) {
      warnings.push({
        code: 'W06_ASK_FEW_OPTIONS',
        line,
        message: `决策 "${ask.id}" 选项少于 2 个`,
        hint: '用分号分隔至少 2 个选项：options: 选项A ; 选项B',
      });
    }
  };

  // Pre-collect sandbox IDs & their declared variable environments for cross-block checks (chart/cases)
  const sandboxEnvs = new Map();
  for (const b of ir.blocks || []) {
    if (b.type === 'sandbox' && b.id) {
      const env = {};
      for (const c of b.controls || []) {
        if (c.id) env[c.id] = Number.isFinite(c.default) ? c.default : c.min;
      }
      for (const f of b.formulas || []) {
        if (f.id) env[f.id] = 0;
      }
      sandboxEnvs.set(b.id, env);
    }
  }

  let hasVerdict = false;

  for (const b of ir.blocks || []) {
    const line = b._line || undefined;

    // Security gate: disallow raw <script>, inline on*= handlers, <iframe>, or javascript: payloads
    // (Exclude explicit :::code blocks and plan code/schema exhibits which render escaped source snippets.)
    const serialized =
      b.type === 'code'
        ? JSON.stringify({ title: b.title, ref: b.ref, lang: b.lang })
        : JSON.stringify(b, (k, v) => (k === 'exhibits' ? undefined : v));
    if (UNSAFE_HTML_RE.test(serialized)) {
      errors.push({
        code: 'E07_UNSAFE_PAYLOAD',
        line,
        message: `块 "${b.id || b.type}" 包含禁用脚本、内联事件属性或危险协议`,
        hint: '移除 <script>/<iframe>/<svg>/on*= 事件属性或 javascript: 协议；展示源码请使用 :::code 块。',
      });
    }

    if (b.type === 'verdict') {
      hasVerdict = true;
      if (!b.lead) warnings.push({ code: 'W02_EMPTY_VERDICT', line, message: 'verdict 块缺少核心结论 lead' });
    }

    if (b.type === 'topology') {
      if (!VALID_TOPOLOGY_KINDS.has(b.kind)) {
        errors.push({
          code: 'E04_INVALID_TOPOLOGY_KIND',
          line,
          message: `拓扑图 "${b.id}" 使用了不支持的类型 "${b.kind}"`,
          hint: `请改用以下合法类型之一：${[...VALID_TOPOLOGY_KINDS].join(', ')}`,
        });
      }
      const nodeIds = new Set();
      for (const n of b.nodes || []) {
        if (!n.id) {
          errors.push({ code: 'E03_EMPTY_NODE_ID', line, message: `拓扑图 "${b.id}" 存在空节点 ID` });
          continue;
        }
        if (nodeIds.has(n.id)) {
          errors.push({
            code: 'E03_DUP_NODE_ID',
            line,
            message: `拓扑图 "${b.id}" 存在重复节点 ID "${n.id}"`,
            hint: `把重复的 "${n.id}" 改为唯一标识。`,
          });
        }
        nodeIds.add(n.id);
        if (visualLength(n.label) > 36) {
          warnings.push({
            code: 'W03_LONG_NODE_LABEL',
            line,
            message: `节点 "${n.id}" 标签过长，建议压缩至 18 汉字以内防换行拥挤`,
          });
        }
      }
      const validIdsHint = nodeIds.size ? `当前已声明节点：[${[...nodeIds].join(', ')}]` : '当前尚未声明任何 nodes 节点。';
      for (const e of b.edges || []) {
        if (!nodeIds.has(e.from) || !nodeIds.has(e.to)) {
          errors.push({
            code: 'E02_DANGLING_EDGE',
            line,
            message: `拓扑图 "${b.id}" 连线 "${e.from} -> ${e.to}" 引用了不存在的节点`,
            hint: validIdsHint,
          });
        }
        if (!e.verb || !e.verb.trim()) {
          warnings.push({
            code: 'W01_EDGE_MISSING_VERB',
            line,
            message: `拓扑图 "${b.id}" 连线 "${e.from} -> ${e.to}" 缺少动作动词标签`,
          });
        }
      }
      for (const st of b.steps || []) {
        for (const nid of st.active || []) {
          if (!nodeIds.has(nid)) {
            errors.push({
              code: 'E02_DANGLING_STEP_NODE',
              line,
              message: `拓扑图 "${b.id}" 回放步骤 "${st.title}" 引用了不存在的节点 "${nid}"`,
              hint: validIdsHint,
            });
          }
        }
      }
      for (const sc of b.scenarios || []) {
        for (const nid of [...(sc.fault || []), ...(sc.active || [])]) {
          if (!nodeIds.has(nid)) {
            warnings.push({
              code: 'W07_DANGLING_SCENARIO_NODE',
              line,
              message: `拓扑图 "${b.id}" 推演情景 "${sc.title}" 引用了未声明节点 "${nid}"`,
              hint: validIdsHint,
            });
          }
        }
      }
    }

    if (b.type === 'plan') {
      const hasWhat = (b.claims || []).some((c) => c.level === 'what');
      if (!hasWhat) {
        warnings.push({ code: 'W04_PLAN_NO_WHAT', line, message: `方案树 "${b.id}" 首层缺少 [what] 行为拆解节点` });
      }
      const walk = (claims) => {
        for (const c of claims || []) {
          for (const a of c.asks || []) checkAsk(a, `方案树 "${b.id}"`, line);
          if (c.children?.length) walk(c.children);
        }
      };
      walk(b.claims);
    }

    if (b.type === 'ask') {
      checkAsk(b, `独立决策 "${b.id}"`, line);
    }

    if (b.type === 'sandbox') {
      const env = {};
      for (const c of b.controls || []) {
        if (!c.id) {
          errors.push({ code: 'E06_EMPTY_CONTROL', line, message: `沙盒 "${b.id}" 存在未命名滑块参数` });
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
                line,
                message: `沙盒 "${b.id}" 公式 "${f.id}" 引用了未定义变量 "${r}"`,
                hint: `当前可用变量：[${Object.keys(env).join(', ')}]（公式按从上到下顺序求值）。`,
              });
            }
          }
          env[f.id] = safeEvalExpr(f.expr, env);
        } catch (err) {
          errors.push({
            code: 'E06_INVALID_FORMULA',
            line,
            message: `沙盒 "${b.id}" 公式 "${f.id}" 语法错误: ${err.message}`,
            hint: '仅支持加减乘除、括号、三元运算、比较/逻辑运算(&&,||,and,or,not) 与 min/max/clamp/abs/round/sqrt/pow/log/exp。',
          });
        }
      }
      for (const r of b.readouts || []) {
        if (r.id && !(r.id in env)) {
          warnings.push({
            code: 'W10_READOUT_UNKNOWN_VAR',
            line,
            message: `沙盒 "${b.id}" 仪表读数 "${r.id}" 未在 controls 或 formulas 中定义`,
            hint: `当前已声明变量：[${Object.keys(env).join(', ')}]`,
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
              line,
              message: `沙盒 "${b.id}" 结论条件 "${v.when}" 无效: ${err.message}`,
              hint: `请检查表达式语法；可用变量：[${Object.keys(env).join(', ')}]`,
            });
          }
        }
      }
      sandboxEnvs.set(b.id, env);
    }

    if (b.type === 'chart') {
      if (!VALID_CHART_KINDS.has(b.kind)) {
        warnings.push({
          code: 'W11_INVALID_CHART_KIND',
          line,
          message: `图表 "${b.id}" 使用了未知类型 "${b.kind}"`,
          hint: `合法图表类型：${[...VALID_CHART_KINDS].join(', ')}`,
        });
      }
      const count =
        b.kind === 'curve'
          ? (b.series || []).reduce((acc, s) => acc + (s.points?.length || 0), 0)
          : (b.items || []).length;
      if (count === 0) {
        warnings.push({
          code: 'W11_EMPTY_CHART',
          line,
          message: `图表 "${b.id}" 没有任何有效数据点`,
          hint: 'curve 用 `points: x1:y1, x2:y2`；bars/phases 用 `- 标签 | value: 数值 | tone: ok`。',
        });
      }
      if (b.bindSandbox && !sandboxEnvs.has(b.bindSandbox)) {
        warnings.push({
          code: 'W12_DANGLING_BIND_SANDBOX',
          line,
          message: `图表 "${b.id}" 的 bindSandbox="${b.bindSandbox}" 未匹配到同页 :::sandbox id`,
          hint: sandboxEnvs.size ? `当前页可用沙盒：[${[...sandboxEnvs.keys()].join(', ')}]` : '当前页没有 :::sandbox 块。',
        });
      }
    }

    if (b.type === 'cases' && b.targetSandbox) {
      if (!sandboxEnvs.has(b.targetSandbox)) {
        warnings.push({
          code: 'W12_DANGLING_TARGET_SANDBOX',
          line,
          message: `案例块 "${b.id}" 的 targetSandbox="${b.targetSandbox}" 未匹配到同页 :::sandbox id`,
        });
      } else {
        const env = sandboxEnvs.get(b.targetSandbox);
        for (const it of b.items || []) {
          if (it.match) {
            try {
              safeEvalExpr(it.match, env);
            } catch (err) {
              warnings.push({
                code: 'W13_INVALID_CASE_MATCH',
                line,
                message: `案例 "${it.title}" 的 match 表达式 "${it.match}" 无效: ${err.message}`,
              });
            }
          }
        }
      }
    }

    if (b.type === 'mockup' && b.frame && !VALID_MOCKUP_FRAMES.has(b.frame)) {
      warnings.push({
        code: 'W14_INVALID_MOCKUP_FRAME',
        line,
        message: `原型 "${b.id}" 使用了未知 frame="${b.frame}"`,
        hint: `合法原型框：${[...VALID_MOCKUP_FRAMES].join(', ')}`,
      });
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
