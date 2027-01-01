import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

// Read only the public client settings from the reviewed v009 asset. Never execute it.
const asset = '/assets/v009/pilotAccount-Bllx1ecx.js';
let source;
for (const host of ['piloto.agendafest.app','12d1aefc.agendafest-piloto.pages.dev']) {
  const response = await fetch('https://'+host+asset,{redirect:'error',signal:AbortSignal.timeout(15000)}).catch(()=>null);
  if (!response?.ok) continue;
  const bytes = Buffer.from(await response.arrayBuffer());
  if (createHash('sha256').update(bytes).digest('hex')==='2eb07b5013529a69c1ca22632c3eac9756daf5e4dfb161f488bac1d1c4b91e26') {
    source=bytes.toString();
    break;
  }
}
assert.ok(source,'No se pudo validar la configuración pública del piloto v009');
function unique(pattern) {
  const matches=new Set(source.match(pattern));
  assert.equal(matches.size,1);
  return [...matches][0];
}
export const settings={
  VITE_PILOT_URL:unique(/https:\/\/[a-z0-9]+\.supabase\.co/g),
  VITE_PILOT_KEY:unique(/sb_publishable_[a-zA-Z0-9_-]+/g),
  VITE_PILOT_EMAIL_MODE:'code', VITE_NATIVE_PILOT:'1'
};
export const define=Object.fromEntries(Object.entries(settings).map(([k,v])=>['import.meta.env.'+k,JSON.stringify(v)]));
