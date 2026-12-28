import { createContext, useEffect, useMemo, useState } from 'react';
import { lineupChanges } from '../services/festivalCatalog';
import type { CatalogEntry } from '../services/festivalCatalog';
import type { ReactNode } from 'react';
import type { FestivalEdition } from '../data/festivalData';
import { normalizeArtistName } from '../data/artistIdentity.mjs';
import { loadArtistDirectory } from '../services/artistDirectory';
import type { ArtistDirectory } from '../services/artistDirectory';
import { agendaSelectionKey, linkAgendaSelection, markAgendaCancellation, useAnnouncedAgenda } from '../services/agendaSelections';
import type { AgendaSelection } from '../services/agendaSelections';
import { findAgendaCandidates, linkFor, validVenueAct } from '../services/agendaReconciliation';
import type { AgendaCandidate } from '../services/agendaReconciliation';
import { getResurrectionArtists } from '../services/resurrectionLineup';
import type { ResurrectionLineupWatch } from '../services/resurrectionLineup';

// A choice is tied to one saved source, not a band name. Updates are local.
export const AgendaReviewContext = createContext<ReadonlyMap<string, AgendaCandidate[]>>(new Map());

export function cancellationChanges(items: readonly AgendaSelection[], watch?: ResurrectionLineupWatch, catalog: CatalogEntry[] = []) {
  const events = new Map<string, string | undefined>();
  const keys = new Set(items.map(agendaSelectionKey));
  for (const entry of catalog) for (const event of lineupChanges(entry).values()) {
    const key = agendaSelectionKey(event);
    if (keys.has(key)) events.set(key, event.cancelled ? event.source : undefined);
  }
  const relevant = items.filter(item => item.editionId === 'resurrection-fest-2027');
  if (!watch || !relevant.length) return events;
  // Reconstruct the verified appearance just before each cancellation. The
  // announcement URL and cancellation URL are different; an equal name alone
  // does not establish a match outside that validated edition history.
  const active = new Map(getResurrectionArtists().map(artist => [normalizeArtistName(artist.name), artist]));
  for (const change of watch.changes) {
    const name = normalizeArtistName(change.artist);
    if (change.kind === 'cancellation') {
      const prior = active.get(name);
      if (prior) {
        const key = agendaSelectionKey({ editionId: watch.editionId, name: prior.name, url: prior.source });
        if (relevant.some(item => agendaSelectionKey(item) === key)) events.set(key, change.source);
      }
      active.delete(name);
    } else {
      const artist = getResurrectionArtists({ editionId: watch.editionId, changes: [change] }).find(item => normalizeArtistName(item.name) === name);
      if (artist) {
        active.set(name, artist);
        const key = agendaSelectionKey({ editionId: watch.editionId, name: artist.name, url: artist.source });
        if (relevant.some(item => agendaSelectionKey(item) === key)) events.set(key, undefined);
      }
    }
  }
  return events;
}

export function AgendaReconciler({ editions, watch, catalog, children }: { catalog?: CatalogEntry[]; editions: FestivalEdition[]; watch?: ResurrectionLineupWatch; children: ReactNode }) {
  const items = useAnnouncedAgenda();
  const [directory, setDirectory] = useState<ArtistDirectory>();
  const relevant = items.some(item => !item.cancelled && editions.some(edition => edition.config.edicionId === item.editionId && edition.days.some(day => day.acts.length)));
  useEffect(() => {
    if (!relevant || directory) return;
    let active = true;
    void loadArtistDirectory().then(result => { if (active) setDirectory(result); }).catch(() => { /* Preserve pending selections. */ });
    return () => { active = false; };
  }, [relevant, directory]);
  const cancellations = useMemo(() => cancellationChanges(items, watch, catalog), [items, watch, catalog]);
  useEffect(() => {
    for (const item of items) {
      const key = agendaSelectionKey(item);
      if (cancellations.has(key)) markAgendaCancellation(item, cancellations.get(key));
    }
  }, [items, cancellations]);
  const plan = useMemo(() => {
    const reviews = new Map<string, AgendaCandidate[]>();
    const updates: Array<{ item: AgendaSelection; link: NonNullable<AgendaSelection['link']> }> = [];
    if (!directory) return { reviews, updates };
    for (const item of items) {
      const key = agendaSelectionKey(item);
      if (item.cancelled || cancellations.get(key)) continue;
      const edition = editions.find(e => e.config.edicionId === item.editionId);
      if (!edition || !edition.days.some(day => day.acts.length)) continue;
      const candidates = findAgendaCandidates(item, edition, directory);
      const old = item.link;
      if (old) {
        const matches = edition.days.flatMap(day => day.acts.filter(act => act.id === old.actId).map(act => ({ act, day: day.id })));
        if (matches.length === 1 && validVenueAct(matches[0].act, matches[0].day, edition) &&
          candidates.some(candidate => candidate.act.id === old.actId && (old.manual || candidate.verified || normalizeArtistName(matches[0].act.band) === normalizeArtistName(old.band)))) {
          const link = linkFor({ ...matches[0], verified: !old.manual }, old.manual);
          const changed = old.changed || ['day', 'stage', 'start', 'end'].some(field => link[field as keyof typeof link] !== old[field as keyof typeof old]);
          updates.push({ item, link: { ...link, ...(changed && { changed: true }) } });
          continue;
        }
      }
      if ((!old || !old.manual) && candidates.length === 1 && candidates[0].verified) {
        const link = linkFor(candidates[0]);
        updates.push({ item, link: { ...link, ...(old && { changed: true }) } });
      } else {
        if (old && !old.suspended) updates.push({ item, link: { ...old, suspended: true } });
        if (candidates.length) reviews.set(key, candidates);
      }
    }
    return { reviews, updates };
  }, [directory, items, editions, cancellations]);
  useEffect(() => { for (const { item, link } of plan.updates) linkAgendaSelection(item, link); }, [plan.updates]);
  return <AgendaReviewContext.Provider value={plan.reviews}>{children}</AgendaReviewContext.Provider>;
}
