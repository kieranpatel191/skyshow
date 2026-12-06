/**
 * Safe recursive-descent mathematical & logical expression evaluator.
 * Zero eval(), zero new Function(), strict CSP compatible.
 * Shared across Node validator/tests and embedded into client runtime.
 */

const FUNCS = {
  min: (...a) => Math.min(...a),
  max: (...a) => Math.max(...a),
  clamp: (v, lo, hi) => Math.min(Math.max(v, lo), hi),
  round: (v, d = 0) => {
    const f = Math.pow(10, d || 0);
    return Math.round(v * f) / f;
  },
  floor: (v) => Math.floor(v),
  ceil: (v) => Math.ceil(v),
  abs: (v) => Math.abs(v),
  sqrt: (v) => Math.sqrt(Math.max(0, v)),
  pow: (a, b) => Math.pow(a, b),
  exp: (v) => Math.exp(v),
  log: (v) => Math.log(Math.max(1e-9, v)),
  sin: (v) => Math.sin(v),
  cos: (v) => Math.cos(v),
};

export function tokenizeExpr(src) {
  const tokens = [];
  let i = 0;
  const s = String(src || '');
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      let dots = 0;
      while (j < s.length && /[0-9.]/.test(s[j])) {
        if (s[j] === '.') dots++;
        j++;
      }
      if (dots > 1) throw new Error(`Invalid number near "${s.slice(i, j)}"`);
      tokens.push({ type: 'num', value: Number(s.slice(i, j)) });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < s.length && /[A-Za-z0-9_]/.test(s[j])) j++;
      const word = s.slice(i, j);
      if (word === 'and') tokens.push({ type: 'op', value: '&&' });
      else if (word === 'or') tokens.push({ type: 'op', value: '||' });
      else if (word === 'not') tokens.push({ type: 'op', value: '!' });
      else if (word === 'true') tokens.push({ type: 'num', value: 1 });
      else if (word === 'false') tokens.push({ type: 'num', value: 0 });
      else tokens.push({ type: 'id', value: word });
      i = j;
      continue;
    }
    const two = s.slice(i, i + 2);
    if (['<=', '>=', '==', '!=', '&&', '||', '**'].includes(two)) {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }
    if ('+-*/%^()?,:<>!'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    throw new Error(`Unexpected token "${ch}" in expression "${s}"`);
  }
  return tokens;
}

export function extractExprIdentifiers(src) {
  const tokens = tokenizeExpr(src);
  const vars = new Set();
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].type === 'id') {
      const next = tokens[i + 1];
      const isCall = next && next.type === 'op' && next.value === '(';
      if (isCall) {
        if (!(tokens[i].value in FUNCS)) {
          throw new Error(`Unknown function "${tokens[i].value}"`);
        }
      } else {
        vars.add(tokens[i].value);
      }
    }
  }
  return [...vars];
}

export function safeEvalExpr(src, env = {}) {
  const tokens = tokenizeExpr(src);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = (expected) => {
    const t = tokens[pos];
    if (!t || (expected && t.value !== expected)) {
      throw new Error(`Expected "${expected}" but got "${t ? t.value : 'EOF'}"`);
    }
    pos++;
    return t;
  };

  function parseTernary() {
    const cond = parseOr();
    if (peek()?.value === '?') {
      consume('?');
      const a = parseTernary();
      consume(':');
      const b = parseTernary();
      return cond ? a : b;
    }
    return cond;
  }

  function parseOr() {
    let left = parseAnd();
    while (peek()?.value === '||') {
      consume('||');
      const right = parseAnd();
      left = (left || right) ? 1 : 0;
    }
    return left;
  }

  function parseAnd() {
    let left = parseCompare();
    while (peek()?.value === '&&') {
      consume('&&');
      const right = parseCompare();
      left = (left && right) ? 1 : 0;
    }
    return left;
  }

  function parseCompare() {
    let left = parseAdd();
    while (['<', '>', '<=', '>=', '==', '!='].includes(peek()?.value)) {
      const op = consume().value;
      const right = parseAdd();
      if (op === '<') left = left < right ? 1 : 0;
      else if (op === '>') left = left > right ? 1 : 0;
      else if (op === '<=') left = left <= right ? 1 : 0;
      else if (op === '>=') left = left >= right ? 1 : 0;
      else if (op === '==') left = Math.abs(left - right) < 1e-9 ? 1 : 0;
      else if (op === '!=') left = Math.abs(left - right) >= 1e-9 ? 1 : 0;
    }
    return left;
  }

  function parseAdd() {
    let left = parseMul();
    while (peek()?.value === '+' || peek()?.value === '-') {
      const op = consume().value;
      const right = parseMul();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseMul() {
    let left = parsePow();
    while (['*', '/', '%'].includes(peek()?.value)) {
      const op = consume().value;
      const right = parsePow();
      if (op === '*') left = left * right;
      else if (op === '/') left = right === 0 ? 0 : left / right;
      else left = right === 0 ? 0 : left % right;
    }
    return left;
  }

  function parsePow() {
    let left = parseUnary();
    if (peek()?.value === '^' || peek()?.value === '**') {
      consume();
      const right = parsePow();
      left = Math.pow(left, right);
    }
    return left;
  }

  function parseUnary() {
    if (peek()?.value === '-') {
      consume('-');
      return -parseUnary();
    }
    if (peek()?.value === '+') {
      consume('+');
      return +parseUnary();
    }
    if (peek()?.value === '!') {
      consume('!');
      return parseUnary() ? 0 : 1;
    }
    return parsePrimary();
  }

  function parsePrimary() {
    const t = peek();
    if (!t) throw new Error('Unexpected end of expression');
    if (t.type === 'num') {
      pos++;
      return t.value;
    }
    if (t.type === 'id') {
      pos++;
      if (peek()?.value === '(') {
        consume('(');
        const args = [];
        if (peek()?.value !== ')') {
          args.push(parseTernary());
          while (peek()?.value === ',') {
            consume(',');
            args.push(parseTernary());
          }
        }
        consume(')');
        const fn = FUNCS[t.value];
        if (!fn) throw new Error(`Unknown function "${t.value}"`);
        return fn(...args);
      }
      if (!(t.value in env)) {
        throw new Error(`Undefined variable "${t.value}"`);
      }
      return Number(env[t.value]);
    }
    if (t.value === '(') {
      consume('(');
      const v = parseTernary();
      consume(')');
      return v;
    }
    throw new Error(`Unexpected token "${t.value}"`);
  }

  const res = parseTernary();
  if (pos < tokens.length) {
    throw new Error(`Unexpected trailing token "${tokens[pos].value}"`);
  }
  return Number.isFinite(res) ? res : 0;
}

/**
 * Emit self-contained browser snippet of the exact same safe evaluator.
 */
export function getClientExprSnippet() {
  return `
const SKY_FUNCS = {
  min: (...a) => Math.min(...a),
  max: (...a) => Math.max(...a),
  clamp: (v, lo, hi) => Math.min(Math.max(v, lo), hi),
  round: (v, d = 0) => { const f = Math.pow(10, d || 0); return Math.round(v * f) / f; },
  floor: (v) => Math.floor(v),
  ceil: (v) => Math.ceil(v),
  abs: (v) => Math.abs(v),
  sqrt: (v) => Math.sqrt(Math.max(0, v)),
  pow: (a, b) => Math.pow(a, b),
  exp: (v) => Math.exp(v),
  log: (v) => Math.log(Math.max(1e-9, v)),
  sin: (v) => Math.sin(v),
  cos: (v) => Math.cos(v)
};
function skyEvalExpr(src, env) {
  const s = String(src || '');
  const tokens = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\\s/.test(ch)) { i++; continue; }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      tokens.push({ t: 'n', v: Number(s.slice(i, j)) });
      i = j; continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < s.length && /[A-Za-z0-9_]/.test(s[j])) j++;
      const w = s.slice(i, j);
      if (w === 'and') tokens.push({ t: 'o', v: '&&' });
      else if (w === 'or') tokens.push({ t: 'o', v: '||' });
      else if (w === 'not') tokens.push({ t: 'o', v: '!' });
      else if (w === 'true') tokens.push({ t: 'n', v: 1 });
      else if (w === 'false') tokens.push({ t: 'n', v: 0 });
      else tokens.push({ t: 'i', v: w });
      i = j; continue;
    }
    const two = s.slice(i, i + 2);
    if (['<=','>=','==','!=','&&','||','**'].includes(two)) { tokens.push({ t: 'o', v: two }); i += 2; continue; }
    tokens.push({ t: 'o', v: ch }); i++;
  }
  let p = 0;
  const pk = () => tokens[p];
  const go = () => tokens[p++];
  const tern = () => {
    const c = lor();
    if (pk()?.v === '?') { go(); const a = tern(); go(); const b = tern(); return c ? a : b; }
    return c;
  };
  const lor = () => { let l = land(); while (pk()?.v === '||') { go(); const r = land(); l = (l || r) ? 1 : 0; } return l; };
  const land = () => { let l = cmp(); while (pk()?.v === '&&') { go(); const r = cmp(); l = (l && r) ? 1 : 0; } return l; };
  const cmp = () => {
    let l = add();
    while (['<','>','<=','>=','==','!='].includes(pk()?.v)) {
      const o = go().v, r = add();
      if (o === '<') l = l < r ? 1 : 0;
      else if (o === '>') l = l > r ? 1 : 0;
      else if (o === '<=') l = l <= r ? 1 : 0;
      else if (o === '>=') l = l >= r ? 1 : 0;
      else if (o === '==') l = Math.abs(l - r) < 1e-9 ? 1 : 0;
      else l = Math.abs(l - r) >= 1e-9 ? 1 : 0;
    }
    return l;
  };
  const add = () => { let l = mul(); while (pk()?.v === '+' || pk()?.v === '-') { const o = go().v, r = mul(); l = o === '+' ? l + r : l - r; } return l; };
  const mul = () => {
    let l = pow();
    while (['*','/','%'].includes(pk()?.v)) {
      const o = go().v, r = pow();
      if (o === '*') l *= r; else if (o === '/') l = r === 0 ? 0 : l / r; else l = r === 0 ? 0 : l % r;
    }
    return l;
  };
  const pow = () => { let l = una(); if (pk()?.v === '^' || pk()?.v === '**') { go(); l = Math.pow(l, pow()); } return l; };
  const una = () => {
    if (pk()?.v === '-') { go(); return -una(); }
    if (pk()?.v === '+') { go(); return +una(); }
    if (pk()?.v === '!') { go(); return una() ? 0 : 1; }
    return pri();
  };
  const pri = () => {
    const x = pk();
    if (!x) return 0;
    if (x.t === 'n') { go(); return x.v; }
    if (x.t === 'i') {
      go();
      if (pk()?.v === '(') {
        go();
        const a = [];
        if (pk()?.v !== ')') { a.push(tern()); while (pk()?.v === ',') { go(); a.push(tern()); } }
        if (pk()?.v === ')') go();
        return SKY_FUNCS[x.v] ? SKY_FUNCS[x.v](...a) : 0;
      }
      return Number(env[x.v] ?? 0);
    }
    if (x.v === '(') { go(); const v = tern(); if (pk()?.v === ')') go(); return v; }
    return 0;
  };
  const out = tern();
  return Number.isFinite(out) ? out : 0;
}`;
}
