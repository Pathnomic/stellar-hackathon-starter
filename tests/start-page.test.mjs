import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

import { MESSAGES } from '../lib/i18n/index.js';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = 'app/start-page.tsx';
const CARD = 'app/wallet-card.tsx';
const read = (file) => readFileSync(path.join(KIT, file), 'utf8');

const PURE = new Map([
  ['isAccountAddress', 'checks the shape and checksum of an address it is given'],
  ['balanceToStroops', 'turns a balance it is given into a number'],
  ['formatTestMoney', 'writes an amount it is given as text'],
  ['explorerTxUrl', 'builds a link from a hash it is given'],
  ['insideTellopPreview', "reads the page's own address, never the network"],
]);
const RUN_AT_LOAD = new Set(['useEffect', 'useLayoutEffect', 'useInsertionEffect', 'useState', 'useMemo']);
const CHAINED = new Set(['then', 'catch', 'finally']);
const FUNDRAISER_PARTS = /fundraiser|example-data|wallet-panel|wallet-actions|wallet-view|live-progress|progress-figures/;

function relativeImports(source) {
  return [...source.matchAll(/(?:from|import)\s+'(\.{1,2}\/[^']+)'/g)].map((match) => match[1]);
}

function closure(start) {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const target of relativeImports(read(file))) {
      const next = path.posix.normalize(path.posix.join(path.posix.dirname(file), target));
      assert.ok(existsSync(path.join(KIT, next)), `${file} imports ${target}, which is not in the kit`);
      visit(next);
    }
  };
  visit(start);
  return [...seen].sort();
}

function stellarCallsAtLoad(file, text = read(file)) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const imported = new Map();
  const namespaces = new Set();
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !/(?:^|\/)lib\/stellar(?:\/|$)/.test(statement.moduleSpecifier.text)) continue;
    const clause = statement.importClause;
    if (clause === undefined || clause.isTypeOnly) continue;
    if (clause.name !== undefined) imported.set(clause.name.text, 'default');
    const bindings = clause.namedBindings;
    if (bindings !== undefined && ts.isNamespaceImport(bindings)) namespaces.add(bindings.name.text);
    for (const element of bindings !== undefined && ts.isNamedImports(bindings) ? bindings.elements : []) {
      if (!element.isTypeOnly) imported.set(element.name.text, (element.propertyName ?? element.name).text);
    }
  }
  const stellarName = (call) => {
    const callee = call.expression;
    if (ts.isIdentifier(callee)) return imported.get(callee.text) ?? null;
    if (ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression) && namespaces.has(callee.expression.text)) return callee.name.text;
    return null;
  };
  const calleeName = (call) => (ts.isIdentifier(call.expression) ? call.expression.text : ts.isPropertyAccessExpression(call.expression) ? call.expression.name.text : null);
  const runsAtLoad = (node) => {
    let at = node.parent;
    while (at !== undefined) {
      if (ts.isFunctionLike(at)) {
        if (at.parent === source) return true;
        const caller = ts.isCallExpression(at.parent) ? calleeName(at.parent) : null;
        if (caller !== null && RUN_AT_LOAD.has(caller)) return true;
        if (caller === null || !CHAINED.has(caller)) return false;
      }
      at = at.parent;
    }
    return true;
  };
  const found = { atLoad: [], onPress: [] };
  const walk = (node) => {
    const name = ts.isCallExpression(node) ? stellarName(node) : null;
    if (name !== null && !PURE.has(name)) (runsAtLoad(node) ? found.atLoad : found.onPress).push(name);
    ts.forEachChild(node, walk);
  };
  walk(source);
  return { atLoad: [...new Set(found.atLoad)].sort(), onPress: [...new Set(found.onPress)].sort() };
}

test('the first page keeps the health marker on its outermost element and a written heading', () => {
  const page = read(PAGE);
  const body = page.slice(page.indexOf('return ('));
  assert.match(body, /^return \(\s*<main className="starting-page print-page" data-tellop-app-marker="ok">/);
  assert.ok(page.includes("<h1>{t('app.title', locale)}</h1>"), 'the page has no literal <h1>');
  assert.ok(page.includes("export const dynamic = 'force-dynamic';"));
  assert.ok(page.includes("from './note-form.jsx'"), 'the notes demo is not on the first page');
});

test('the first page shows the Stellar test network badge in every language', () => {
  const page = read(PAGE);
  assert.ok(page.includes("<Badge variant=\"outline\">{t('stellar.testNetwork', locale)}</Badge>"), 'the badge is not on the page');
  assert.equal(MESSAGES.en['stellar.testNetwork'], 'Stellar test network');
  for (const locale of Object.keys(MESSAGES)) assert.ok(MESSAGES[locale]['stellar.testNetwork']?.trim(), `${locale} has no badge words`);
});

test('as the page loads, the one Stellar call is freighterStatus(); everything else waits for a press', () => {
  assert.deepEqual(relativeImports(read(PAGE)).filter((target) => target.includes('lib/stellar/')), []);
  assert.deepEqual(stellarCallsAtLoad(PAGE), { atLoad: [], onPress: [] });
  const card = stellarCallsAtLoad(CARD);
  assert.deepEqual(card.atLoad, ['freighterStatus']);
  assert.deepEqual(card.onPress, ['buildPayment', 'connectWallet', 'fundWithTestMoney', 'loadBalances', 'signWithWallet', 'submitSigned']);
});

test('the load check does catch a Stellar call at load: in an effect, in its chained answer and in the drawing itself', () => {
  const source = read(CARD);
  for (const [from, to, caught] of [
    ['let wanted = true;', "let wanted = true;\n    void loadBalances('G');", 'loadBalances'],
    ['if (wanted) setWallet(', "void connectWallet();\n      if (wanted) setWallet(", 'connectWallet'],
    ['const balanceTurn = useRef(0);', "const balanceTurn = useRef(0);\n  void fundWithTestMoney('G');", 'fundWithTestMoney'],
  ]) {
    assert.equal(source.split(from).length, 2, `the plant's place is not unique: ${from}`);
    const planted = stellarCallsAtLoad(CARD, source.replace(from, to));
    assert.deepEqual(planted.atLoad, [caught, 'freighterStatus'].sort(), `${caught} at load was not caught`);
  }
  const imports = "import { fundWithTestMoney } from '../lib/stellar/friendbot.ts';";
  assert.equal(source.split(imports).length, 2, "the plant's import place is not unique");
  const reading = source
    .replace(imports, `${imports}\nimport { loadDeployment as readRecord } from '../lib/stellar/server.ts';\nimport * as stellar from '../lib/stellar';`)
    .replace('let wanted = true;', 'let wanted = true;\n    void readRecord();\n    void stellar.readContract();');
  assert.deepEqual(stellarCallsAtLoad(CARD, reading).atLoad, ['freighterStatus', 'loadDeployment', 'readContract']);
});

test('nothing of the fundraiser reaches the first page, and none of its words', () => {
  const reached = closure(PAGE);
  assert.ok(reached.includes(CARD) && reached.includes('lib/stellar/freighter.ts'), 'the import walk found nothing, so nothing was measured');
  assert.deepEqual(reached.filter((file) => FUNDRAISER_PARTS.test(file)), []);
  const keys = new Set();
  for (const file of [PAGE, CARD]) {
    const source = read(file);
    assert.doesNotMatch(source, /fundrais|donat|contracts\//i, file);
    for (const match of source.matchAll(/\bt\(\s*'([^']+)'/g)) keys.add(match[1]);
  }
  assert.ok(keys.size >= 20, 'almost no words were found, so nothing was measured');
  for (const key of keys) {
    assert.ok(Object.hasOwn(MESSAGES.en, key), `${key} is not a word`);
    assert.doesNotMatch(key, /^(?:fundraiser|example)\./, key);
    assert.doesNotMatch(MESSAGES.en[key], /fundrais|donat/i, `en ${key}`);
    assert.doesNotMatch(MESSAGES.tr[key], /bağış|kampanya/i, `tr ${key}`);
  }
});
