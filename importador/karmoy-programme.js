const acts = require('./karmoy-acts.json');
const source = 'https://www.karmoygeddon.no/schedule';
const editionId = 'karm-ygeddon-metal-festival-2027';
const days = new Map([['THURSDAY 29 APRIL','2027-04-29'],['FRIDAY 30 APRIL','2027-04-30'],['SATURDAY 1 MAY','2027-05-01']]);
const stages = new Map([['Gassco Stage – Main stage','Gassco Stage'],['Ovenpaa – Small Stage','Ovenpaa']]);

// Only these reviewed acts in this edition can move. A replacement, ambiguous
// name, incomplete schedule or conflicting stage needs an explicit review.
function readProgramme($) {
  function visible(node) {
    if (node.type === 'text') return node.data;
    if (['script','style','noscript','template'].includes(node.name)) return '';
    const text = (node.children || []).map(visible).join('');
    return /^(p|div|br|h[1-6]|li)$/.test(node.name) ? '\n' + text + '\n' : text;
  }
  const lines = $('body').toArray().map(visible).join('\n').replace(/\u200b/g,'').split('\n')
    .map(s => s.trim().replace(/\s+/g,' ')).filter(Boolean);
  if (!lines.some(line => /29TH OF APRIL TO 1ST OF MAY 2027/i.test(line))) throw Error('Edición sin confirmar.');
  let day, stage;
  const rows = new Map();
  for (const line of lines) {
    if (days.has(line)) { day = days.get(line); stage = null; continue; }
    if (stages.has(line)) { stage = stages.get(line); continue; }
    if (!day || !/^\d{1,2}[.:]\d{2}/.test(line) || /doors open/i.test(line)) continue;
    const match = /^([01]\d|2[0-3])[.:]([0-5]\d)\s*[-–]\s*([01]\d|2[0-3])[.:]([0-5]\d)\s*[-–]\s*(.+)$/.exec(line);
    const id = match && Object.hasOwn(acts,match[5].toUpperCase()) && acts[match[5].toUpperCase()];
    if (!id || !stage || rows.has(id)) throw Error('Actuación nueva, ambigua o incompleta. Revisar la parrilla.');
    const minutes = (h,m) => (+h + (+h < 12 ? 24 : 0)) * 60 + +m;
    const from = minutes(match[1],match[2]), to = minutes(match[3],match[4]);
    if (to <= from || to > 28*60 || [...rows.values()].some(r =>
      r.day === day && r.stage === stage && r.from < to && r.to > from)) throw Error('Horario incompatible con el escenario.');
    rows.set(id,{id,day,stage,start:match[1]+':'+match[2],end:match[3]+':'+match[4],from,to});
  }
  if (rows.size !== Object.keys(acts).length) throw Error('Parrilla incompleta. Se conserva la última versión.');
  return [...rows.values()].map(({from,to,...row})=>row).sort((a,b)=>a.id.localeCompare(b.id));
}
module.exports = {readProgramme,source,editionId};
