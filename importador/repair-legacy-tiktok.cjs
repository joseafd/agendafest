const fs=require('node:fs');const path=require('node:path');const {readSnapshot,replaceDirectory}=require('./artist-directory-storage');
// Only the documented invalid legacy TikTok placeholder. Missing means unknown,
// not an explicitly suppressed null; do not touch validated or locked fields.
function removeLegacyTikTok(file,{apply=false}={}){const {data,revision}=readSnapshot(file);const candidates=data.artists.filter(a=>a.fields?.tiktokUrl==='124'||a.fields?.tiktokUrl===124);const targets=candidates.filter(a=>!a.locked?.includes('tiktokUrl'));if(apply&&targets.length){for(const row of targets)delete row.fields.tiktokUrl;replaceDirectory(file,revision,JSON.stringify(data,null,2)+'\n');}return {found:candidates.length,removed:apply?targets.length:0,eligible:targets.length,protected:candidates.length-targets.length};}
if(require.main===module){const file=path.resolve(__dirname,'../src/data/artistProfiles.json');const args=process.argv.slice(2);if(args.some(a=>a!=='--apply'))throw Error('Uso: node importador/repair-legacy-tiktok.cjs [--apply]');console.log(JSON.stringify(removeLegacyTikTok(file,{apply:args.includes('--apply')})));}
module.exports={removeLegacyTikTok};
