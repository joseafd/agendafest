// Explicit, local operation. stdout is compatible with review-artist-coverage.mjs.
const fs=require('node:fs/promises');
const path=require('node:path');
const { collectAppearances }=require('./artist-identity-review');
const { acquireMetadata }=require('./incremental-metadata');
(async()=>{
  const [catalog,roadburn,reviewedOn,manifest,...flags]=process.argv.slice(2);
  if(!catalog||!roadburn||!reviewedOn||!manifest||flags.length>1||(flags.length&&flags[0]!=='--fetch'))
    throw new Error('Uso: node importador/acquire-artist-metadata.js catalogo.json roadburn.json AAAA-MM-DD solicitud.json [--fetch]');
  const read=async file=>JSON.parse(await fs.readFile(file,'utf8'));
  const [c,r,d,m]=await Promise.all([read(catalog),read(roadburn),read(path.join(__dirname,'../src/data/artistProfiles.json')),read(manifest)]);
  const result=await acquireMetadata({appearances:await collectAppearances(c,r,reviewedOn),directory:d,manifest:m,reviewedOn,
    cacheFile:path.join(__dirname,'temp','incremental-metadata-v1.json'),fetchEnabled:flags.includes('--fetch'),
    userAgent:process.env.AGENDAFEST_METADATA_USER_AGENT??''});
  console.error(JSON.stringify({mode:result.mode,metrics:result.metrics,status:result.status},null,2));
  console.log(JSON.stringify(result.manifest,null,2));
})().catch(error=>{console.error(error.message);process.exitCode=1;});
