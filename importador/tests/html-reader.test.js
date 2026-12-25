const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../html-reader');

test('reads inert HTML, entities, attributes and ordered selections', () => {
  const $ = load('<main><section><a href="/one">A &amp; B</a><!-- note --><a href="/two">C</a></section></main><script type="application/ld+json">{"name":"Band"}</script>');
  assert.deepEqual($('main, section').find('a').map((i, node) => $(node).text()).get(), ['A & B', 'C']);
  assert.equal($('a').eq(-1).attr('href'), '/two');
  assert.equal($('a').first().next().attr('href'), '/two');
  assert.equal($('a').last().prev().attr('href'), '/one');
  assert.equal($('a').closest('section').length, 1);
  assert.equal($('a').first().attr('__proto__'), undefined);
  assert.equal($('script[type="application/ld+json"]').text(), '{"name":"Band"}');
});
test('isolates clone mutations and supports fixture serialization', () => {
  const $ = load('<section><b>Band</b><i>Old</i></section>');
  const copy = $('section').clone();
  copy.find('i').remove();
  assert.equal(copy.text(), 'Band');
  assert.equal($('section').text(), 'BandOld');
  $('section').prepend('<span>New</span>');
  assert.equal($('section').children().first().text(), 'New');
  assert.match($.html(), /<span>New<\/span>/);
});
test('rejects unreasonable input prior to selector traversal', () => {
  assert.throws(() => load(null), TypeError);
  assert.throws(() => load('x'.repeat(12 * 1024 * 1024 + 1)), /demasiado grande/);
  assert.throws(() => load('<div>'.repeat(300) + 'x' + '</div>'.repeat(300)), /demasiado complejo/);
});
