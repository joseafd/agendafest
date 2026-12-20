import { expect, it } from 'vitest';
import { reviewArtistCoverage } from '../../tools/artist-coverage';
import type { ArtistRecord } from '../../src/services/artistDirectory';

const a = { edition: 'copenhell-2027', name: 'Alpha', url: 'https://copenhell.dk/artist/alpha' };
const b = { edition: 'copenhell-2027', name: 'Beta', url: 'https://copenhell.dk/artist/beta' };
const record: ArtistRecord = { id: 'af-alpha', name: 'Alpha', scheduled: [], sources: [a], fields: {
  country: null, instagramUrl: '124', genre: 'Doom metal',
}, locked: ['country'] };
const date = '2026-12-20';

it('computes effective coverage and proposes only effective, unprotected gaps without mutating state', () => {
  const snapshot = { artists: [record] };
  const before = JSON.stringify(snapshot);
  const review = reviewArtistCoverage([a], snapshot, [{url:a.url, state:'read', profile:{
    country:'Denmark', genre:'Rock', instagramUrl:'https://instagram.com/alpha',
  }}], date);
  expect(review.editions[a.edition].fields.country.protectedMissing).toBe(1);
  expect(review.editions[a.edition].fields.genre.available).toBe(1);
  expect(review.proposals.map(p=>[p.field,p.status])).toEqual([
    ['genre','retained-existing'],['country','protected'],['instagramUrl','candidate'],
  ]);
  expect(review.proposals[2]).toMatchObject({url:a.url,reviewedOn:date,value:'https://instagram.com/alpha'});
  expect(JSON.stringify(snapshot)).toBe(before);
  expect(reviewArtistCoverage([a], snapshot, [], date).proposals).toEqual([]);
});

it('rejects reused links, new Spotify-based associations and unconfirmed source observations', () => {
  const link='https://instagram.com/shared';
  const id='1234567890123456789012';
  const verified: ArtistRecord = {id:'af-beta',name:'Beta',scheduled:[],sources:[],fields:{},locked:[],verifiedSpotify:id};
  const result = reviewArtistCoverage([a,b],{artists:[record,verified]},[
    {url:a.url,state:'read',profile:{instagramUrl:link}},
    {url:b.url,state:'read',profile:{instagramUrl:link,spotifyUrl:'https://open.spotify.com/artist/'+id}},
  ],date);
  expect(result.proposals.every(p=>p.status==='conflict')).toBe(true);
  const failed = reviewArtistCoverage([a],{artists:[record]},[{url:a.url,state:'unconfirmed',profile:{genre:'Metal'}}],date);
  expect(failed.proposals).toEqual([]);
  expect(failed.observations[0].state).toBe('unconfirmed');
});

it('recognizes existing official media and does not propose a second image',()=>{
  const image='https://copenhell.dk/wp-content/uploads/2026/10/artist.jpg';
  const result=reviewArtistCoverage([{...a,profile:{imageUrl:image}}],{artists:[]},[],date);
  expect(result.editions[a.edition].fields.imageUrl.available).toBe(1);
});

it('reports narrative candidates separately from structured proposals and blocks a biography with contradictory protected facts',()=>{
  const narrative = {
    facts:{country:{value:'Dinamarca',paragraph:1,rule:'nationality-before-exact-name'},formedYear:{value:'2013',paragraph:2,rule:'explicit-formation-year'}},
    description:'Alpha es una banda originaria de Dinamarca. La formación se constituyó en 2013.',
  };
  const observations=[{url:a.url,state:'read',narrative}];
  const clean=reviewArtistCoverage([a],{artists:[]},observations,date);
  expect(clean.proposals.map(p=>[p.field,p.status])).toEqual([['country','candidate-review'],['description','candidate-review']]);
  expect(clean.proposals[1].narrative?.facts.formedYear.paragraph).toBe(2);
  expect(clean.editions[a.edition].fields.description.available).toBe(0);
  const protectedReview=reviewArtistCoverage([a],{artists:[record]},observations,date);
  expect(protectedReview.proposals.map(p=>[p.field,p.status])).toEqual([['country','protected'],['description','conflict']]);
  const existing: ArtistRecord={...record, fields:{country:'Dinamarca',description:'Existing'},locked:[]};
  const retained=reviewArtistCoverage([a],{artists:[existing]},observations,date);
  expect(retained.proposals.find(p=>p.field==='description')?.status).toBe('retained-existing');
});

it('accepts equivalent localized countries when retaining a short biography candidate',()=>{
  const existing: ArtistRecord={...record, fields:{country:'Belgium'},locked:['country']};
  const narrative={facts:{country:{value:'Bélgica',paragraph:1,rule:'nationality-before-exact-name'},formedYear:{value:'2013',paragraph:2,rule:'explicit-formation-year'}},description:'Alpha es una banda originaria de Bélgica. La formación se constituyó en 2013.'};
  const result=reviewArtistCoverage([a],{artists:[existing]},[{url:a.url,state:'read',narrative}],date);
  expect(result.proposals.find(p=>p.field==='description')?.status).toBe('candidate-review');
});
