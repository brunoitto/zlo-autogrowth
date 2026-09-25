import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import ts from 'typescript';
const code = ts.transpileModule(readFileSync('src/components/theme-selector.tsx', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX }
}).outputText;
function mount(hour, saved = null, blocked = false) {
  let now = new Date(2026, 8, 24, hour, 0, 0), callback, cleanup, state;
  const listeners = new Map();
  const root = { dataset: {} };
  const window = { addEventListener: (k, f) => listeners.set(k, f), removeEventListener: k => listeners.delete(k), dispatchEvent: e => listeners.get(e.type)?.(e) };
  const context = { exports: {}, require: name => name === 'react' ? {
    useState: initial => [initial, value => { state = value; }], useEffect: fn => { cleanup = fn(); }
  } : name === 'react/jsx-runtime' ? { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) } : { SunMoon: 'icon' },
    Date: class extends Date { constructor(...args) { super(...(args.length ? args : [now])); } },
    window, document: { documentElement: root, addEventListener() {}, removeEventListener() {} },
    localStorage: { getItem() { if (blocked) throw Error(); return saved; }, setItem(k, v) { if (blocked) throw Error(); saved = v; } },
    setTimeout: fn => { callback = fn; return 1; }, clearTimeout() {},
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init.detail; } }
  };
  vm.runInNewContext(code, context);
  const tree = context.exports.ThemeSelector();
  return { theme: () => root.dataset.theme, preference: () => state, saved: () => saved,
    tick: hour => { now = new Date(2026, 8, 24, hour, 0, 0); callback(); },
    choose: value => tree.props.children[1].props.onChange({ target: { value } }),
    cleanup: () => { cleanup(); assert.equal(listeners.size, 0); } };
}
for (const [hour, expected] of [[0,'dark'],[5,'dark'],[6,'light'],[17,'light'],[18,'dark'],[23,'dark']]) {
  const app = mount(hour); assert.equal(app.theme(), expected); app.cleanup();
}
const app = mount(5); app.tick(6); assert.equal(app.theme(), 'light'); app.tick(18); assert.equal(app.theme(), 'dark');
app.choose('light'); app.tick(23); assert.equal(app.theme(), 'light'); assert.equal(app.saved(), 'light');
app.choose('dark'); app.tick(9); assert.equal(app.theme(), 'dark');
app.choose('auto'); assert.equal(app.theme(), 'light'); app.cleanup();
assert.equal(mount(9, 'dark').theme(), 'dark');
assert.equal(mount(23, 'light').theme(), 'light');
assert.equal(mount(9, 'invalid').theme(), 'light');
const blocked = mount(9, null, true); blocked.choose('dark'); blocked.tick(10); assert.equal(blocked.theme(), 'dark');
console.log('Tema: horários, transições, escolha manual, persistência, storage indisponível e limpeza OK.');
