import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';

const sharing = readFileSync(new URL('../src/share.js', import.meta.url), 'utf8');

test('failed PNG export leaves the selection share open with text and link actions only', async () => {
  for (const toBlob of [done => done(null), () => { throw new Error('Canvas export blocked'); }]) {
    const nodes = new Map(), noop = () => {}, node = key => {
      if (!nodes.has(key)) nodes.set(key, {style: {}, hidden: false,
        classList: {add: noop, remove: noop, toggle: noop}, querySelectorAll: () => [],
        setAttribute: noop, removeAttribute: noop});
      return nodes.get(key);
    };
    const pop = Object.assign(node('#share-pop'), {addEventListener: noop, querySelector: node, focus: noop});
    const page = vm.createContext({
      URL, location: new URL('https://example.com'), shareLinks: noop, localStorage: {getItem: () => null},
      $: id => id === 'share-pop' ? pop : {addEventListener: noop}, navigator: {}, innerWidth: 500,
      document: {addEventListener: noop, documentElement: {}, body: {}}, addEventListener: noop,
      newRedaction: () => ({}), kindsIn: () => new Set(), tokenize: () => [], units: () => [], esc: String,
      CARD_SHAPES: {tall: [1080, 1920]}, drawCard: () => ({canvas: {toBlob}, words: []}), getComputedStyle: () => ({getPropertyValue: () => ''}),
    });
    vm.runInContext(sharing, page);
    await vm.runInContext("openShare({text: 'Selected words'}); current.card", page).catch(noop);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(node('.sp-preview').hidden, true);
    assert.equal(node('[data-act="download"]').hidden, true);
    assert.equal(node('[data-act="copy-text"]').hidden, false);
    assert.match(node('.sp-post').innerHTML, /Check yours on example.com/);
  }
});
