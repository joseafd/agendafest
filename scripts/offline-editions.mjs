// Explicit, offline regeneration only from a reviewed festival-catalog-state snapshot.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const raw=await readFile(process.argv[2]);
const sourceBlob=createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex');
assert.equal(sourceBlob,'d0310494653a64add159884ec82a753115ffc086','Revisar la versión del catálogo');
const source=JSON.parse(raw);
const ids=['copenhell-2027','leyendas-del-rock-2027','z-live-2027'];
const editions=source.editions.filter(e=>ids.includes(e.id));
assert.deepEqual(editions.map(e=>e.id),ids);
assert.equal(source.wacken2027.id,'wacken-open-air-2027');
await writeFile(new URL('../src/data/offlineEditions.json',import.meta.url),
  JSON.stringify({version:1,sourceBlob,editions,wacken2027:source.wacken2027})+'\n');
