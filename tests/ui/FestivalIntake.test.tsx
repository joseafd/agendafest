import { fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { announcedProfile } from '../../src/services/announcedBandProfiles';
import { LineupThumbnail } from '../../src/components/LineupThumbnail';
import { CatalogFestivalPreview } from '../../src/components/CatalogFestivalPreview';
import { catalogEdition } from '../../src/services/festivalCatalog';
import { testPilots2027 } from '../../src/data/testPilots2027';
import { auditAnnouncedIntake, auditFestivalIntake } from '../../src/services/festivalIntakeAudit';
import { indexArtistDirectory } from '../../src/services/artistDirectory';
import type { ArtistRecord } from '../../src/services/artistDirectory';
import directoryRaw from '../../src/data/artistProfiles.json';
import { withReviewIdentityLinks } from '../../src/data/reviewArtistIdentity';
import { readFileSync } from 'node:fs';
import { readFestivalCatalog } from '../../src/services/festivalCatalog';
import { readFestivalNews } from '../../src/services/festivalNews';
import { editionTicketPage, festivalHeroLogo, editionHeroVideo, watchedHeroVideo } from '../../src/data/festivalEditionPresentation';
import { reviewedFestivalNews } from '../../src/data/reviewedFestivalNews';
import { selectOfficialFestivalNews } from '../../src/components/FestivalNewsPanel';
import { useFestivalArtworkCandidates } from '../../src/data/festivalArtwork';
import { getResurrectionArtists, readResurrectionWatch } from '../../src/services/resurrectionLineup';
import { readRoadburnFeed } from '../../src/services/roadburnFeed';
import { readSpotifyReview } from '../../src/services/spotifyPhotoReview';
import { AnnouncedBandList, formatProgrammeDay, formatProgrammeStage } from '../../src/components/AnnouncedBandDetail';
import type { AnnouncedBand } from '../../src/components/AnnouncedBandDetail';
import { getCatalogArtists } from '../../src/services/festivalCatalog';
import resuVideo from '../../src/assets/resu-2027-hero.mp4';

const photo = 'https://www.alcatraz.be/img/bands/europe.jpg';
const url = 'https://www.alcatraz.be/en/bands/europe';

it.skipIf(!process.env.AGENDAFEST_INTAKE_SNAPSHOT || !process.env.AGENDAFEST_ROADBURN_SNAPSHOT)('usa la misma estructura de tarjeta en los diez carteles reales guardados', async () => {
  const raw = JSON.parse(readFileSync(process.env.AGENDAFEST_INTAKE_SNAPSHOT!, 'utf8'));
  const catalog = readFestivalCatalog(raw)!;
  const lists = new Map<string, AnnouncedBand[]>();
  for (const entry of [...catalog, ...testPilots2027.catalog].filter(entry => entry.id.endsWith('-2027'))) {
    const artists = getCatalogArtists(entry) ?? [];
    if (artists.length) lists.set(entry.id, artists.map(artist => ({ ...artist, source: { type: artist.sourceType ?? 'artist', url: artist.url } })));
  }
  lists.set('resurrection-fest-2027', getResurrectionArtists(readResurrectionWatch(raw.resurrectionLineup)).map(artist => ({ name: artist.name, source: { type: 'announcement', url: artist.source } })));
  const roadburn = readRoadburnFeed(JSON.parse(readFileSync(process.env.AGENDAFEST_ROADBURN_SNAPSHOT!, 'utf8')))!;
  lists.set('roadburn-2027', roadburn.artists.map(artist => ({ name: artist.title, source: { type: 'artist', url: artist.url } })));
  expect(lists.size).toBe(10);
  for (const [editionId, artists] of lists) {
    const samples = [...new Set([artists[0], artists.find(artist => artist.programme?.stage), artists.find(artist => !artist.programme?.stage)].filter(Boolean))] as AnnouncedBand[];
    const view = render(<AnnouncedBandList artists={samples} editionId={editionId} festival={editionId} language="es" />);
    await waitFor(() => expect(view.container.querySelectorAll('.af-band-quick-card > .af-band-quick-follow')).toHaveLength(samples.length));
    const cards = [...view.container.querySelectorAll<HTMLLIElement>('li.af-catalog-artist-with-photo')];
    expect(cards).toHaveLength(samples.length);
    for (const card of cards) {
      expect(card.dataset.cardActions).toBe('true');
      expect(card.querySelector(':scope > .af-agenda-compact')).toBeTruthy();
      expect(card.querySelector(':scope > .af-band-quick-follow')).toBeTruthy();
      expect(card.querySelector('.af-artist-card-media')).toBeTruthy();
      const sample = samples.find(artist => card.querySelector('.af-agenda-compact')?.getAttribute('aria-label')?.includes(': ' + artist.name + ' ·'))!;
      expect(sample).toBeTruthy();
      const caption = card.querySelector('.af-catalog-artist-name')!;
      const rows = [...caption.querySelectorAll('.af-catalog-artist-area')].map(node => node.textContent);
      expect(rows.slice(0, 2)).toEqual([sample.programme ? formatProgrammeDay(sample.programme.date, 'es') : 'Día pendiente', sample.programme?.stage ? formatProgrammeStage(sample.programme.stage) : 'Escenario pendiente']);
      expect(within(card).getByRole('button', { name: /^Guardar en Mi agenda:/ })).toBeTruthy();
    }
    view.unmount();
  }
});

it('reutiliza una foto oficial de ficha sin miniatura en la cuadrícula, con carga diferida', async () => {
  vi.stubGlobal('IntersectionObserver', undefined);
  try {
    const { container } = render(<LineupThumbnail name="EUROPE" officialUrl={url} profile={{ imageUrl: photo }} />);
    await waitFor(() => expect(container.querySelector('img')?.getAttribute('src')).toBe(photo));
    expect(container.querySelector('img')?.getAttribute('loading')).toBe('lazy');
  } finally { vi.unstubAllGlobals(); }
});

it('conserva la foto de detalle como alternativa sin saltarse bloqueos de Studio', () => {
  const thumb = 'https://example.com/thumb.jpg';
  const official = { imageUrl: photo, thumbnailUrl: thumb };
  expect(announcedProfile(official, undefined, undefined, true)).toMatchObject({ imageUrl: thumb, detailImageUrl: photo });
  const record = { id: 'a', name: 'EUROPE', scheduled: [], sources: [], fields: {}, locked: ['imageUrl' as const] };
  const suppressed = announcedProfile(official, record, undefined, true);
  expect(suppressed?.imageUrl).toBeUndefined();
  expect(suppressed?.detailImageUrl).toBeUndefined();
  expect(announcedProfile(official, { ...record, fields: { imageUrl: null }, locked: [] }, undefined, true)?.detailImageUrl).toBeUndefined();
});

it.each(testPilots2027.catalog)('ofrece las fuentes de alta revisadas sin activar monitores: $id', entry => {
  const media = testPilots2027.media[entry.id];
  const { container } = render(<CatalogFestivalPreview entry={entry} config={catalogEdition(entry).config} reviewMedia={media} language="es" onBack={() => {}} />);
  expect(container.querySelector(`a[href="${media.tickets}"]`)).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Novedades' }));
  for (const article of media.news.items ?? []) expect(container.querySelector(`a[href="${article.url}"]`)).not.toBeNull();
  expect(media.news.items?.length).toBe(entry.id === 'rock-imperium-2027' ? 3 : 1);
  fireEvent.click(screen.getByRole('button', { name: 'Recinto' }));
  expect(container.querySelector(`a[href="${media.venueInfo}"]`)).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Histórico' }));
  expect(container.querySelector(`a[href="${media.historyInfo}"]`)).not.toBeNull();
});

it('audita disponibilidad efectiva de fotos y genera pendientes sin inventar datos del organizador', () => {
  const directory = indexArtistDirectory(withReviewIdentityLinks(directoryRaw.artists as ArtistRecord[]));
  const reports = testPilots2027.catalog.map(entry => auditFestivalIntake(entry, directory, testPilots2027.media[entry.id]));
  const [rock, alcatraz] = reports;
  expect(rock.roster).toBe(33);
  expect(rock.missingStage).toHaveLength(33);
  expect(rock.media.news).toBe(3);
  expect(rock.review).toContain('artist-artwork');
  expect(alcatraz.roster).toBe(120);
  expect(alcatraz.photos).toBe(120);
  expect(alcatraz.media.newsArchive).toBe(false);
  expect(alcatraz.review).not.toContain('news');
  printReports(reports);
});

function printReports(reports: ReturnType<typeof auditFestivalIntake>[]) {
  console.table(reports.map(({ id, roster, photos, logos, missingCountry, missingGenre, missingDate, missingStage, missingBiography, missingVideo, missingWebsite, missingMusic, review, media }) => ({ id, roster, photos, logos, missingCountry: missingCountry.length, missingGenre: missingGenre.length, missingDate: missingDate.length, missingStage: missingStage.length, missingBiography: missingBiography.length, missingVideo: missingVideo.length, missingWebsite: missingWebsite.length, missingMusic: missingMusic.length, review: review.join(', '), ...media })));
}

// Optional read-only audit of a downloaded catalogue snapshot. Never runs a
// monitor, changes the catalogue or writes to state branches.
it.skipIf(!process.env.AGENDAFEST_INTAKE_SNAPSHOT)('audita las ediciones 2027 de una copia local del catálogo', () => {
  const raw = JSON.parse(readFileSync(process.env.AGENDAFEST_INTAKE_SNAPSHOT!, 'utf8'));
  const entries = readFestivalCatalog(raw);
  expect(entries).not.toBeNull();
  const review = process.env.AGENDAFEST_SPOTIFY_REVIEW_SNAPSHOT
    ? readSpotifyReview(JSON.parse(readFileSync(process.env.AGENDAFEST_SPOTIFY_REVIEW_SNAPSHOT, 'utf8'))) : undefined;
  const directory = indexArtistDirectory(review ? withReviewIdentityLinks(directoryRaw.artists as ArtistRecord[]) : directoryRaw.artists as ArtistRecord[]);
  const news = readFestivalNews(raw.news, entries!);
  const newsFor = (id: string) => {
    const manual = reviewedFestivalNews(id, 'es');
    const snapshot = selectOfficialFestivalNews(manual, news.get(id));
    return snapshot ? { items: snapshot.items, archive: { title: '', url: snapshot.archive } } : manual;
  };
  const reports = entries!.filter(entry => entry.id.endsWith('-2027')).map(entry => {
    const artwork = renderHook(() => useFestivalArtworkCandidates(entry.id)).result.current;
    return auditFestivalIntake(entry, directory, {
      logo: festivalHeroLogo(entry.festivalId), tickets: editionTicketPage(entry.id),
      video: watchedHeroVideo(entry.id, entry.heroClip) ?? editionHeroVideo(entry.id),
      poster: raw.posters?.find((poster: { editionId: string }) => poster.editionId === entry.id) || artwork.some(candidate => candidate.kind === 'poster'),
      venueInfo: entry.evidence.location, news: newsFor(entry.id),
    }, review);
  });
  const watch = readResurrectionWatch(raw.resurrectionLineup);
  expect(watch).toBeDefined();
  reports.push(auditAnnouncedIntake('resurrection-fest-2027', getResurrectionArtists(watch).map(artist => ({ name: artist.name, url: artist.source })), directory, {
    logo: festivalHeroLogo('resurrection-fest'), video: resuVideo,
    poster: raw.posters?.find((poster: { editionId: string }) => poster.editionId === 'resurrection-fest-2027'),
    tickets: 'https://tickets.resurrectionfest.es/es/resurrection-fest-2027', venueInfo: 'https://www.resurrectionfest.es/info/', news: newsFor('resurrection-fest-2027'),
  }, review));
  if (process.env.AGENDAFEST_ROADBURN_SNAPSHOT) {
    const roadburn = readRoadburnFeed(JSON.parse(readFileSync(process.env.AGENDAFEST_ROADBURN_SNAPSHOT, 'utf8')));
    expect(roadburn).not.toBeNull();
    reports.push(auditAnnouncedIntake('roadburn-2027', roadburn!.artists.map(artist => ({ name: artist.title, url: artist.url })), directory, {
      logo: festivalHeroLogo('roadburn'), tickets: 'https://roadburn.com/tickets/', venueInfo: 'https://roadburn.com/faq/',
      video: editionHeroVideo('roadburn-2027'), news: newsFor('roadburn-2027'),
    }, review));
  }
  printReports(reports);
  if (review) {
    for (const entry of testPilots2027.catalog) {
      if (!reports.some(report => report.id === entry.id)) reports.push(auditFestivalIntake(entry, directory, testPilots2027.media[entry.id], review));
    }
    const coverage = reports.map(report => ({ festival: report.id, total: report.roster, previas: report.photos,
      candidatas: report.reviewPhotos.length, disponibles: report.photos + report.reviewPhotos.length, pendientes: report.missingAfterReview.length }));
    console.table(coverage);
    console.table(reports.map(report => ({ festival: report.id, noticias: report.media.news, sinPais: report.missingCountry.length,
      sinGenero: report.missingGenre.length, sinBio: report.missingBiography.length, sinEnlaceMusical: report.missingMusic.length,
      sinVideo: report.missingVideo.length, sinWeb: report.missingWebsite.length, sinDia: report.missingDate.length, sinEscenario: report.missingStage.length })));
    for (const report of reports) if (report.missingAfterReview.length) console.log(`${report.id}: ${report.missingAfterReview.join(', ')}`);
    const totals = coverage.reduce((sum, row) => ({ total: sum.total + row.total, previas: sum.previas + row.previas,
      candidatas: sum.candidatas + row.candidatas, disponibles: sum.disponibles + row.disponibles, pendientes: sum.pendientes + row.pendientes }),
      { total: 0, previas: 0, candidatas: 0, disponibles: 0, pendientes: 0 });
    console.log('Cobertura de datos (no carga de imágenes):', totals, `Propuestas no aplicadas: ${review.size - totals.candidatas}`);
    expect(totals.disponibles + totals.pendientes).toBe(totals.total);
  }
});
