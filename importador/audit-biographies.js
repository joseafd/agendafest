// Read-only audit of artist profiles and the underlying workbook, including historical rows.
const path = require('node:path');
const X = require('xlsx');
const {artists} = require('../src/data/artistProfiles.json');
const {createQualityChecker} = require('./artist-quality');
const {socials,report} = require('./import-report');

async function audit() {
  const book = X.readFile(path.join(__dirname,'../AgendaFest.xlsx'));
  const rows = X.utils.sheet_to_json(book.Sheets.Artistas,{header:1}).slice(1);
  const check = await createQualityChecker(artists);
  const profiles = artists.map(a=>({...a.fields,name:a.name,artistId:a.id}));
  const excel = rows.map(r=>({name:r[1],description:r[10],youtubeUrl:r[5],instagramUrl:r[8],
    facebookUrl:r[9],officialWebsite:r[17],tiktokUrl:r[18],xUrl:r[19],
    artistId:artists.find(a=>a.name===r[1] && r[7] && a.fields.spotifyUrl===r[7])?.id}));
  const summarize = data=>{
    const issues=data.flatMap(fields=>check({name:fields.name,artistId:fields.artistId,fields,matchByName:true})
      .filter(i=>i.severity!=='pending').map(i=>({name:fields.name,field:i.field,code:i.code})));
    const duplicates=report(data).duplicates.filter(i=>i.field!=='actuación');
    const counts=Object.fromEntries(['description','officialWebsite',...socials].map(field=>[field,data.filter(a=>a[field]).length]));
    return {total:data.length,counts,issues,duplicates};
  };
  return {directory:summarize(profiles),excel:summarize(excel)};
}
if (require.main===module) audit().then(result=>console.log(JSON.stringify(result,null,2)));
module.exports={audit};
