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
    { oldName: 'AA WILLIAMS', visible: 'A.A. Williams', source: 'a-a-williams', oldId: 'af-437b71e40e6c6df410eb', spotify: '1D0MStnRzJeelcnDjeBo8O' },
    { oldName: 'DOGMA', visible: 'DOGMA', source: 'dogma', oldId: 'af-552e23fe35c37d7c73be', spotify: '4R6XPuqGShFESRVkCePaxj' },
  ];
  for (const { oldName, visible, source, oldId, spotify } of cases) {
    const act = acts.find(a => a.band === oldName)!;
    const byAct = directory.findScheduled(oldName, act.bio?.spotifyUrl, editionId, act.id)!;
    const url = `https://hellfest.fr/artiste/${source}`;
    expect(directory.findAnnounced(visible, url)?.id).toBe(byAct.id);
    expect(directory.findAnnounced(visible, 'https://example.test/other')).toBeUndefined();
    expect(directory.findScheduled(oldName, act.bio?.spotifyUrl, 'otro-2026', act.id)).toBeUndefined();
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
  expect(artistOriginLabel('ROYAUME-UNI / UK', 'es')).toBe('Reino unido');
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
