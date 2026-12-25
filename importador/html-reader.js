// Small, deliberately limited HTML-reader API for AgendaFest's static sources.
// parse5 parses inert HTML; it neither executes scripts nor downloads resources.
const { parse, parseFragment, serialize } = require('parse5');
const { adapter } = require('parse5-htmlparser2-tree-adapter');
const css = require('css-select');
const dom = require('domutils');
const { cloneNode, isTag } = require('domhandler');

const unique = nodes => dom.uniqueSort([...new Set(nodes)]);
const tags = nodes => nodes.filter(isTag);
const matches = (nodes, selector) => selector === undefined ? nodes : nodes.filter(node => isTag(node) && css.is(node, selector));

class Selection {
  constructor(values = []) {
    this.values = values;
    this.length = values.length;
    for (let i = 0; i < values.length; i++) this[i] = values[i];
  }
  toArray() { return this.values.slice(); }
  get(index) { return index === undefined ? this.toArray() : this.values.at(index); }
  first() { return new Selection(this.values.slice(0, 1)); }
  last() { return new Selection(this.values.slice(-1)); }
  eq(index) { const item = this.get(index); return new Selection(item === undefined ? [] : [item]); }
  slice(...args) { return new Selection(this.values.slice(...args)); }
  each(callback) {
    for (let i = 0; i < this.length; i++) if (callback.call(this.values[i], i, this.values[i]) === false) break;
    return this;
  }
  map(callback) {
    const result = [];
    this.each((i, value) => {
      const next = callback.call(value, i, value);
      if (next != null) result.push(...(Array.isArray(next) ? next : [next]));
    });
    return new Selection(result);
  }
  filter(predicate) {
    return new Selection(typeof predicate === 'function' ?
      this.values.filter((node, i) => predicate.call(node, i, node)) : matches(this.values, predicate));
  }
  text() { return dom.textContent(this.values); }
  html() { return this.length ? serialize(this.values[0], { treeAdapter: adapter }) : null; }
  attr(name) { const attrs = this.values[0]?.attribs; return attrs && Object.hasOwn(attrs, name) ? attrs[name] : undefined; }
  hasClass(name) { return this.values.some(node => (node.attribs?.class ?? '').split(/\s+/).includes(name)); }
  is(selector) { return matches(this.values, selector).length > 0; }
  find(selector) {
    return new Selection(unique(this.values.flatMap(node => css.selectAll(selector, node))));
  }
  children(selector) {
    return new Selection(matches(unique(this.values.flatMap(node => tags(dom.getChildren(node)))), selector));
  }
  parent(selector) {
    return new Selection(matches(unique(this.values.map(node => dom.getParent(node)).filter(node => node && isTag(node))), selector));
  }
  next(selector) {
    return new Selection(matches(unique(this.values.map(node => dom.nextElementSibling(node)).filter(Boolean)), selector));
  }
  prev(selector) {
    return new Selection(matches(unique(this.values.map(node => dom.prevElementSibling(node)).filter(Boolean)), selector));
  }
  closest(selector) {
    const found = [];
    for (const start of this.values) {
      for (let node = start; node && isTag(node); node = dom.getParent(node)) {
        if (css.is(node, selector)) { found.push(node); break; }
      }
    }
    return new Selection(unique(found));
  }
  clone() { return new Selection(this.values.map(node => cloneNode(node, true))); }
  remove() { for (const node of this.values) dom.removeElement(node); return this; }
  prepend(html) {
    for (const node of this.values) {
      const fragment = parseFragment(node, html, { treeAdapter: adapter });
      for (const child of [...fragment.children].reverse()) dom.prependChild(node, child);
    }
    return this;
  }
}

function load(html) {
  if (typeof html !== 'string') throw new TypeError('HTML reader requires decoded text');
  // Downloader-specific byte limits are retained. The independent bound here
  // prevents accidental oversized inputs from other callers, including tests.
  if (Buffer.byteLength(html, 'utf8') > 12 * 1024 * 1024) throw new RangeError('HTML demasiado grande');
  const document = parse(html, { treeAdapter: adapter });
  // Before any selector/text traversal, reject unreasonable depth and node
  // count. Use an iterative traversal so the guard cannot overflow the stack.
  const stack = [[document, 0]];
  let count = 0;
  while (stack.length) {
    const [node, depth] = stack.pop();
    if (++count > 300000 || depth > 256) throw new RangeError('HTML demasiado complejo');
    for (const child of node.children ?? []) stack.push([child, depth + 1]);
  }
  const select = value => {
    if (typeof value === 'string') return new Selection(css.selectAll(value, document));
    if (value instanceof Selection) return value;
    return new Selection(Array.isArray(value) ? value : value ? [value] : []);
  };
  select.html = () => serialize(document, { treeAdapter: adapter });
  return select;
}

module.exports = { load };
