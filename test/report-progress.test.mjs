import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';

const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');

test('changing period replaces progress with the saved notice or the worker error', async () => {
  const bounds = {first: '2025-01-01', last: '2026-12-06'}, nodes = new Map(), attrs = new Map();
  let err, renders = 0;
  const noop = () => {}, element = id => {
    if (!nodes.has(id)) nodes.set(id, {classList: {add: noop, remove: noop}, addEventListener: noop,
      setAttribute: (k, v) => attrs.set(k, v), removeAttribute: k => attrs.delete(k)});
    return nodes.get(id);
  };
  const page = vm.createContext({
    Blob, URL, URLSearchParams, location: new URL('https://example.com'), innerWidth: 1200,
    IntersectionObserver: class { observe() {} }, ResizeObserver: class { observe() {} }, addEventListener: noop,
    document: {getElementById: element, addEventListener: noop, querySelector: noop, querySelectorAll: () => [], body: {style: {}}},
    localStorage: {getItem: () => null, setItem: noop},
    Worker: class {
      postMessage({id, type}) {
        if (type === 'aggregate') this.onmessage({data: {type: 'progress', phase: 'Finding patterns', done: 0, total: 1}});
        this.onmessage({data: type === 'aggregate' && err ? {id, type: 'error', message: err}
          : {id, type: 'result', result: type === 'bounds' ? bounds : type === 'aggregate' ? {bounds} : null}});
      }
    },
    bounds, render: () => renders++,
  });
  element('worker-src').textContent = '';
  vm.runInContext(app, page);
  await vm.runInContext(`saved = {cutoff: bounds.last}; D = {bounds}; renderAll = render;
    setPeriod({kind: 'all'})`, page);
  assert.match(element('notice').innerHTML, /Saved in this browser/);
  assert.equal(renders, 1);
  err = 'worker could not analyse the package';
  await vm.runInContext("setPeriod({kind: 'year', anchor: bounds.last})", page);
  assert.match(element('notice').innerHTML, /worker could not analyse the package/);
  assert.equal(attrs.has('aria-busy'), false);
  assert.equal(renders, 1);
});
