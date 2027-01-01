import { expect, it } from 'vitest';
import { createElement, useLayoutEffect } from 'react';
import { render, screen } from '@testing-library/react';
import { agendaFestData } from '../../src/data/festivalData';
import { applyArtistProfile, loadArtistDirectory } from '../../src/services/artistDirectory';
import { savedArtistId, toggleFollowedBand, readFollowedBands, useFollowedBands } from '../../src/services/bandFollowing';
import { artistOriginLabel, genreLabels } from '../../src/utils/artistLabels';

it('vincula actuaciones concretas sin conservar la biografía ni los enlaces del homónimo', async () => {
  const directory = await loadArtistDirectory();
  const editionId = 'resurrection-fest-2026';
  const acts = agendaFestData[editionId].days.flatMap(day => day.acts);
  const cases = [
    { oldName: 'AA WILLIAMS', visible: 'A.A. Williams', source: 'a-a-williams', rejected: '3dRfiJ2650SZu6GbydcHNb', oldId: 'af-437b71e40e6c6df410eb', spotify: '1D0MStnRzJeelcnDjeBo8O' },
    { oldName: 'DOGMA', visible: 'DOGMA', source: 'dogma', rejected: '5PxwnAyDeI22zgN023OTFt', oldId: 'af-552e23fe35c37d7c73be', spotify: '4R6XPuqGShFESRVkCePaxj' },
  ];
  for (const { oldName, visible, source, rejected, oldId, spotify } of cases) {
    const act = acts.find(a => a.band === oldName)!;
    const byAct = directory.findScheduled(oldName, act.bio?.spotifyUrl, editionId, act.id)!;
    const url = `https://hellfest.fr/artiste/${source}`;
    expect(directory.findAnnounced(visible, url)?.id).toBe(byAct.id);
    expect(directory.findAnnounced(visible, 'https://example.test/other')).toBeUndefined();
    expect(act.bio?.spotifyUrl).toBe(`https://open.spotify.com/artist/${spotify}`);
    expect(directory.findScheduled(oldName, undefined, 'otro-2026', act.id)).toBeUndefined();
    expect(directory.findScheduled(oldName, `https://open.spotify.com/artist/${rejected}`, 'otro-2026', act.id)).toBeUndefined();
    const profile = applyArtistProfile(act.bio!, byAct);
    expect(profile.description).toBeUndefined();
    expect(profile.spotifyUrl).toBe(`https://open.spotify.com/artist/${spotify}`);
    const saved = { reference: { kind: 'directory' as const, editionId: '', name: oldName, artistId: oldId }, savedAt: 123 };
    expect(savedArtistId(saved, directory)).toBe(byAct.id);
    toggleFollowedBand(saved.reference, directory, byAct.id);
    expect(readFollowedBands()).toHaveLength(1);
    toggleFollowedBand({ kind: 'announced', editionId: 'hellfest-2027', name: visible, url }, directory, byAct.id);
    expect(readFollowedBands()).toHaveLength(0);
  }
});

it('normaliza variantes de género sin fusionar subgéneros y muestra el país con la inicial en mayúscula', () => {
  expect(genreLabels('Post Rock / post-rock; Dark Folk')).toEqual(['post-rock', 'dark folk']);
  expect(artistOriginLabel('ROYAUME-UNI / UK', 'es')).toBe('Reino Unido');
});

it('agrupa las grafías de los carteles activos sin inferir géneros a partir de etiquetas más amplias', () => {
  expect(genreLabels('Punkrock, PUNK ROCK; Nu-Metal; nu metal; POST HARDCORE, post-hardcore; post black metal, post-black metal'))
    .toEqual(['punk rock', 'nu metal', 'post-hardcore', 'post-black metal']);
  expect(genreLabels('DEATH METAL MELODIQUE; death metal mélodique, melodic death metal; death metal; death metal técnico'))
    .toEqual(['death metal melódico', 'death metal', 'death metal técnico']);
  expect(genreLabels('METAL ALTERNATIF; ALTERNATIVE METAL; Alternative; rock alternativo; nu-metalcore; metalcore'))
    .toEqual(['metal alternativo', 'alternative', 'rock alternativo', 'nu-metalcore', 'metalcore']);
});

it('refleja un seguimiento guardado antes de que se active la suscripción de la ficha', async () => {
  const directory = await loadArtistDirectory();
  const reference = { kind: 'announced' as const, editionId: 'hellfest-2027', name: 'DOGMA', url: 'https://hellfest.fr/artiste/dogma' };
  function EarlyUpdate() {
    const saved = useFollowedBands();
    useLayoutEffect(() => { toggleFollowedBand(reference, directory); }, []);
    return createElement('output', null, saved.length);
  }
  render(createElement(EarlyUpdate));
  expect(screen.getByRole('status').textContent).toBe('1');
});

it('comparte identidad y perfil de Arch Enemy y Korpiklaani con Z! Live sin fusionar homónimos', async () => {
  const directory = await loadArtistDirectory();
  const arch = directory.findAnnounced('Arch Enemy', 'https://zliverock.com/artistas/arch-enemy/');
  expect(arch?.id).toBe(directory.findAnnounced('ARCH ENEMY', 'https://hellfest.fr/artiste/arch-enemy')?.id);
  expect(arch?.id).toBe(directory.findAnnounced('Arch Enemy', 'https://www.graspop.be/en/bands/arch-enemy')?.id);
  expect(arch?.fields.spotifyUrl).toContain('0DCw6lHkzh9t7f8Hb4Z0Sx');
  expect(arch?.fields.description).toBeTruthy();
  expect(directory.findAnnounced('Arch Enemy', 'https://otro.example/arch-enemy')).toBeUndefined();
  expect(directory.findAnnounced('Korpiklaani', 'https://zliverock.com/artistas/korpiklaani/')?.id)
    .toBe(directory.findAnnounced('Korpiklaani', 'https://www.graspop.be/en/bands/korpiklaani')?.id);
});

it('vincula apariciones acreditadas por su fuente exacta sin extender la identidad a otros carteles', async () => {
  const directory = await loadArtistDirectory();
  const cases = [
    ["Gutalax", "https://www.leyendasdelrockfestival.com/line-up/", "af-3184f952dc7e86107a9b"],
    ["Vendetta FM", "https://www.leyendasdelrockfestival.com/line-up/", "af-ce7a9ec603189ccf54a5"],
    ["Vindicta", "https://www.leyendasdelrockfestival.com/line-up/", "af-4a66a1a64e5aeab142cf"],
    ["Angelus Apatrida", "https://www.leyendasdelrockfestival.com/line-up/", "af-bb1e8cd8fa7a41a8a206"],
    ["Party Cannon", "https://www.leyendasdelrockfestival.com/line-up/", "af-f20b1955342e28124c56"],
    ["Therion", "https://www.leyendasdelrockfestival.com/line-up/", "af-3c16a7379b8a100e3e30"],
    ["Blue Medusa", "https://www.leyendasdelrockfestival.com/line-up/", "af-adaef574bfdf1cb0602b"],
    ["Prom Kinks", "https://www.leyendasdelrockfestival.com/line-up/", "af-09cb218af3a356080594"],
    ["Grave Digger", "https://zliverock.com/artistas/grave-digger/", "af-0f3029196bb3a05e681e"],
    ["Daeria", "https://zliverock.com/artistas/daeria/", "af-d679d01bc3c929d7d3ce"],
    ["Amon Amarth", "https://zliverock.com/artistas/amon-amarth/", "af-8bbc0464d12de82c9756"],
    ["Stratovarius", "https://zliverock.com/artistas/stratovarius/", "af-92808972f95642df7323"],
    ["Vendetta FM", "https://zliverock.com/artistas/vendetta-fm/", "af-ce7a9ec603189ccf54a5"],
    ["Symphony X", "https://zliverock.com/artistas/symphony-x/", "af-f0dd7c5d8757699ee77a"],
    ["Primordial", "https://zliverock.com/artistas/primordial/", "af-0640477976d2c8ad557f"],
  ] as const;
  for (const [name, url, id] of cases) {
    const artist = directory.findAnnounced(name, url);
    expect(artist?.id).toBe(id);
    expect(directory.findAnnounced(name, 'https://otro.example/' + encodeURIComponent(name))).toBeUndefined();
    expect(artist?.fields.genre).toBeTruthy();
    expect(artist?.fields.country).toBeTruthy();
  }
  const leyendas = 'https://www.leyendasdelrockfestival.com/line-up/';
  const atlantis = directory.findAnnounced('The Fall of Atlantis', leyendas);
  expect(atlantis?.id).toBe('af-6d822a273e6eb408ea8d');
  expect(directory.findAnnounced('The Fall of Atlantis', 'https://otro.example/atlantis')).toBeUndefined();
  const old = {kind:'scheduled' as const, editionId:'resurrection-fest-2026', name:'THE FALL OF ATLANTIS',
    actId:'2026-07-03-DesertStage-thefallofatlantis-1'};
  expect(savedArtistId({reference:old,savedAt:1},directory)).toBe(atlantis?.id);
  expect(applyArtistProfile({},atlantis!,true)).toMatchObject({
    spotifyUrl:'https://open.spotify.com/artist/3Twn0VZHaOZ2A5qZKzywb2',
    facebookUrl:'https://www.facebook.com/TheFallOfAtlantis',
    youtubeUrl:'https://www.youtube.com/user/TheFallOfAtlantis',
  });
  // Both festival entries now point to the same setlist.fm artist (23e28c43).
  expect(directory.findAnnounced('Fuet!', leyendas)?.id).toBe('af-93572b6360d57e506a36');
  expect(directory.findAnnounced('Fuet!', 'https://otro.example/fuet')).toBeUndefined();
  const daeria = directory.findAnnounced('Daeria', 'https://zliverock.com/artistas/daeria/')!;
  const profile = applyArtistProfile({}, daeria, true);
  expect(profile.spotifyUrl).toContain('1Ohy5ahjQyXh0TTPH5WV3Y');
  expect(profile.description).not.toContain('sello discográfico');
  expect(directory.findById('af-93572b6360d57e506a36')?.fields.description).not.toContain('Menorca');
  expect(directory.findAnnounced('Arch Enemy', 'https://zliverock.com/artistas/arch-enemy/')?.fields.description).not.toMatch(/1995|1996/);
});

it('conserva los favoritos de las fichas duplicadas de Therion y Prom Kinks al consolidarlas', async () => {
  const directory = await loadArtistDirectory();
  const leyendas = 'https://www.leyendasdelrockfestival.com/line-up/';
  const cases = [
    { name: 'Therion', oldId: 'af-5b1c6ee33e0fd7943353', target: 'af-3c16a7379b8a100e3e30',
      previousUrl: 'https://hellfest.fr/artiste/therion', previousEdition: 'hellfest-2027' },
    { name: 'Prom Kinks', oldId: 'af-5c32ae8d91cd9c9d61ed', target: 'af-09cb218af3a356080594',
      previousUrl: 'https://www.resurrectionfest.es/%F0%9F%94%A5-resurrection-fest-eg-2027-primeros-artistas-first-artists-%F0%9F%A4%98', previousEdition: 'resurrection-fest-2027' },
  ];
  for (const { name, oldId, target, previousUrl, previousEdition } of cases) {
    const old = { kind: 'directory' as const, editionId: '', name, artistId: oldId };
    expect(directory.findById(oldId)?.id).toBe(target);
    expect(directory.findAnnounced(name, previousUrl)?.id).toBe(target);
    expect(directory.findAnnounced(name, leyendas)?.id).toBe(target);
    expect(savedArtistId({ reference: old, savedAt: 123 }, directory)).toBe(target);
    const previous = { kind: 'announced' as const, editionId: previousEdition, name, url: previousUrl };
    expect(savedArtistId({ reference: previous, artistId: oldId, savedAt: 124 }, directory)).toBe(target);
    toggleFollowedBand(old, directory, target);
    expect(readFollowedBands().some(saved => savedArtistId(saved, directory) === target)).toBe(true);
    toggleFollowedBand({ kind: 'announced', editionId: 'leyendas-del-rock-2027', name, url: leyendas }, directory, target);
    expect(readFollowedBands().some(saved => savedArtistId(saved, directory) === target)).toBe(false);
  }
});

