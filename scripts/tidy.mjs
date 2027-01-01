// 找没用的导入、变量和占位语句：node scripts/tidy.mjs 只看，加 --fix 动手删。
// 只删算起来没有副作用的；带函数调用的（可能用掉随机数、建了模型）只列出来，由人判断。
import fs from 'node:fs'; import path from 'node:path'; import { parseSync } from 'rolldown/experimental';
const fix = process.argv.includes('--fix'), list = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? list(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []);
const PURE = new Set(['Literal', 'Identifier', 'ArrowFunctionExpression', 'FunctionExpression']);
const pure = n => !n || PURE.has(n.type) || (['BinaryExpression', 'LogicalExpression'].includes(n.type) && pure(n.left) && pure(n.right)) || (n.type === 'UnaryExpression' && pure(n.argument)) || (n.type === 'MemberExpression' && !n.optional && pure(n.object) && (!n.computed || pure(n.property))) || (n.type === 'ConditionalExpression' && pure(n.test) && pure(n.consequent) && pure(n.alternate)) || (n.type === 'ArrayExpression' && n.elements.every(pure)) || (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'Math' && n.callee.property.name !== 'random' && n.arguments.every(pure));
let left = 0;
for (const f of list('src')) for (let round = 0; round < 6; round++) {
  const s = fs.readFileSync(f, 'utf8'), ast = parseSync(f, s).program, use = {}, cut = [], decl = [], imp = [];
  const walk = (n, p, k) => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach(x => walk(x, p, k)); return; } if (!n.type) return;
    if (n.type === 'Identifier' && !(p.type === 'MemberExpression' && k === 'property' && !p.computed) && !(p.type === 'Property' && k === 'key' && !p.computed && !p.shorthand) && !(p.type === 'MethodDefinition' && k === 'key')) use[n.name] = (use[n.name] || 0) + 1;
    if (n.type === 'ExpressionStatement' && n.expression.type === 'UnaryExpression' && n.expression.operator === 'void' && n.expression.argument.type === 'Identifier') { cut.push([n.start, n.end, ['BlockStatement', 'Program', 'SwitchCase'].includes(p.type) ? '' : ';']); return; }
    if (n.type === 'VariableDeclaration' && p.type !== 'ForStatement' && p.type !== 'ForOfStatement' && p.type !== 'ForInStatement' && p.type !== 'ExportNamedDeclaration') decl.push(n);
    if (n.type === 'ImportDeclaration') { imp.push(n); return; }
    for (const q in n) if (q !== 'type' && q !== 'start' && q !== 'end') { if (n.type === 'Property' && n.shorthand && q === 'key') continue; walk(n[q], n, q); } };
  walk(ast, {}, '');
  for (const d of imp) { const dead = d.specifiers.filter(x => !use[x.local.name]); if (!dead.length) continue; const keep = d.specifiers.filter(x => !dead.includes(x)); console.log(f, '导入没用', dead.map(x => x.local.name).join(' '));
    if (!keep.length) { let e = d.end; if (s[e] === '\n') e++; cut.push([d.start, e]); } else if (d.specifiers.every(x => x.type === 'ImportSpecifier')) cut.push([d.start, d.end, `import { ${keep.map(x => s.slice(x.start, x.end)).join(', ')} } from ${d.source.raw};`]); }
  for (const d of decl) { const dead = d.declarations.filter(x => x.id.type === 'Identifier' && use[x.id.name] === 1); if (!dead.length) continue; const go = dead.filter(x => pure(x.init)), stay = dead.filter(x => !pure(x.init)); if (go.length) console.log(f, '变量没用', go.map(x => x.id.name).join(' ')); if (stay.length && (round === 0 && !fix || round && fix)) { left += stay.length; console.log(f, '  留给人看', stay.map(x => x.id.name + ' = ' + s.slice(x.init.start, x.init.end).slice(0, 70)).join(' | ')); }
    if (!go.length) continue; const keep = d.declarations.filter(x => !go.includes(x)); cut.push([d.start, d.end, keep.length ? `${d.kind} ${keep.map(x => s.slice(x.start, x.end)).join(', ')};` : '']); }
  if (!cut.length || !fix) { if (cut.length) console.log(f, '占位或可删', cut.length, '处'); break; }
  /* 一层套一层的，里层先删，外层下一轮再来 */ const ok = cut.filter(a => !cut.some(b => b !== a && b[0] >= a[0] && b[1] <= a[1] && (b[0] !== a[0] || b[1] !== a[1]))).sort((a, b) => b[0] - a[0]); let o = s; for (const [a, b, t = ''] of ok) o = o.slice(0, a) + t + o.slice(b); fs.writeFileSync(f, o.replace(/[ \t]+\n/g, '\n'));
}
console.log('要人看的', left);
