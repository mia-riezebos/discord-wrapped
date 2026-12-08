import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';

const sharing = readFileSync(new URL('../src/share.js', import.meta.url), 'utf8');

test('a phone-sized reel frame fills the exported PNG without SVG viewBox scaling', async () => {
  const copy = {style: {width: '400px', height: '720px'}}, noop = () => {};
  const frame = {
    append: noop, remove: noop, querySelectorAll: () => [], cloneNode: () => copy,
    getBoundingClientRect: () => ({width: 400, height: 720}),
  };
  const canvas = {
    getContext: () => ({drawImage: (image, x, y, width, height) => {
      const svg = decodeURIComponent(image.src.split(',')[1]);
      assert.match(svg, /^<svg [^>]*width="1080" height="1944">/);
      assert.match(svg, /<foreignObject width="1080" height="1944">/);
      assert.doesNotMatch(svg, /viewBox=/);
      assert.deepEqual([x, y, width, height], [0, 0, 1080, 1944]);
    }}),
    toBlob: (done, type) => done(type),
  };
  const context = {
    URL, location: new URL('https://example.com'), shareLinks: noop,
    $: () => ({addEventListener: noop}),
    document: {
      addEventListener: noop, styleSheets: [], adoptedStyleSheets: [],
      createElement: tag => tag === 'canvas' ? canvas : {style: {}, append: noop},
      createTreeWalker: () => ({nextNode: () => false}),
    },
    NodeFilter: {SHOW_TEXT: 4}, getComputedStyle: () => ({}),
    XMLSerializer: class { serializeToString() { return '<body />'; } },
    Image: class { async decode() {} },
  };
  vm.runInNewContext(sharing, context);
  const card = await context.renderCard({snapshot: () => frame}, 'tall', {}, new Map());
  assert.deepEqual([...card.size], [1080, 1944]);
  assert.deepEqual(copy.style, {width: '400px', height: '720px', position: 'relative', left: '0', transform: 'scale(2.7)', transformOrigin: 'top left'});
  assert.equal(await card.blob, 'image/png');
  assert.deepEqual([canvas.width, canvas.height], [1080, 1944]);
});
