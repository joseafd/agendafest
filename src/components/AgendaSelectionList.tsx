import { MusicMatch } from './MusicFriends';
import { BandFollowButton } from './BandFollowButton';
import { useContext, useState } from 'react';
import { AgendaReviewContext } from './AgendaReconciler';
import { linkFor } from '../services/agendaReconciliation';
import { CalendarCheck } from 'lucide-react';
import type { Language } from '../utils/translations';
import { agendaSelectionKey, removeAgendaAppearance, linkAgendaSelection } from '../services/agendaSelections';
import type { AgendaAppearance, ResolvedSelection } from '../services/agendaSelections';
import { agendaLabels } from './AgendaAppearanceToggle';
import { LineupThumbnail } from './LineupThumbnail';
import { AnnouncedBandDetail, SpotifyReviewLink, formatProgrammeStage } from './AnnouncedBandDetail';
import type { AnnouncedBand } from './AnnouncedBandDetail';
import { useArtistDirectory } from '../hooks/useArtistDirectory';
import { readCatalogArtistProfile } from '../services/festivalCatalog';
import type { CatalogArtistProfile } from '../services/festivalCatalog';
import { announcedProfile } from '../services/announcedBandProfiles';
import { getOfficialFestivalPhoto } from '../data/officialFestivalPhotos';
import { getCatalogArtistPhoto } from '../data/catalogArtistPhotos';
import { selectSpotifyReviewPhoto, useSpotifyPhotoReview } from '../services/spotifyPhotoReview';
import type { SpotifyReviewPhoto } from '../services/spotifyPhotoReview';
import './AgendaSelection.css';

export type AgendaSelectionAppearance = AgendaAppearance & { profile?: CatalogArtistProfile; sourceType?: 'artist' | 'announcement' };

export function AgendaSelectionList({ items, language, showDayHeading = true, appearances = [] }: { items: readonly ResolvedSelection[]; language: Language; showDayHeading?: boolean; appearances?: readonly AgendaSelectionAppearance[] }) {
  const labels = agendaLabels[language];
  const reviews = useContext(AgendaReviewContext);
  const directory = useArtistDirectory(Boolean(items.length));
  const photoReview = useSpotifyPhotoReview();
  const [detail, setDetail] = useState<{ band: AnnouncedBand; item: ResolvedSelection; candidate?: SpotifyReviewPhoto }>();
  const byKey = new Map(appearances.map(appearance => [agendaSelectionKey(appearance), appearance]));
  const format = new Intl.DateTimeFormat(language, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const groups = new Map<string, ResolvedSelection[]>();
  [...items].sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || a.name.localeCompare(b.name, language))
    .forEach(item => { const day = item.date ?? ''; groups.set(day, [...(groups.get(day) ?? []), item]); });
  return <>{[...groups].map(([day, entries]) => <section key={day} className="af-agenda-selection-group">
    {showDayHeading && <h3>{day ? format.format(new Date(day + 'T00:00:00Z')) : labels.day}</h3>}
    <ul className="af-agenda-selection-list af-agenda-photo-grid">{entries.map(item => {
      const current = byKey.get(agendaSelectionKey(item));
      const official = readCatalogArtistProfile(current?.profile, item.url);
      const record = directory?.findAnnounced(item.name, item.url, official.spotifyUrl);
      const thumbnail = getCatalogArtistPhoto(item.editionId, item);
      const source = thumbnail ? `./images/artist-thumbnails/${thumbnail.file}` : getOfficialFestivalPhoto(item.name, item.url)?.image;
      const candidate = photoReview.index && directory ? selectSpotifyReviewPhoto(photoReview.index, item.editionId, item.name, item.url, record, announcedProfile(official, record, source, true)) : undefined;
      return <li className="af-agenda-selection-row af-agenda-photo-card af-band-quick-card" key={agendaSelectionKey(item)}>
      {current && !item.cancelled && !item.unavailable ? <button className="af-agenda-photo-open" type="button" aria-haspopup="dialog" aria-label={record?.fields.displayName ?? item.name} onClick={() => setDetail({ item, candidate, band: { name: current.name, source: { type: current.sourceType ?? 'artist', url: current.url }, profile: current.profile, programme: current.programme } })}>
        <LineupThumbnail name={item.name} officialUrl={item.url} profile={current.profile} src={source} width={thumbnail?.width} height={thumbnail?.height} reviewPhoto={candidate?.thumbnailUrl} />
      </button> : <LineupThumbnail name={item.name} officialUrl={item.url} profile={current?.profile} src={source} width={thumbnail?.width} height={thumbnail?.height} reviewPhoto={candidate?.thumbnailUrl} />}
      <div><strong className="af-artist-name-text">{record?.fields.displayName ?? item.name}</strong><MusicMatch language={language} source={item} artist={record?.id}/><small className="af-agenda-stage">{item.stage ? formatProgrammeStage(item.stage) : labels.stage}</small>
        {item.cancelled ? <strong>{labels.cancelled}</strong> : item.link ? <><small className="af-agenda-time">{item.link.start}–{item.link.end} · {labels.previous}</small></> : <small className="af-agenda-time">{labels.time}</small>}
        {item.unavailable && !item.cancelled && <small>{labels.unavailable}</small>}
        <a href={item.cancelled ?? item.url} target="_blank" rel="noopener noreferrer">{labels.official}</a>
        {!item.cancelled && !!reviews.get(agendaSelectionKey(item))?.length && <div className="af-agenda-review">
          <strong>{labels.choose}</strong>
          {reviews.get(agendaSelectionKey(item))!.map(candidate => <button key={candidate.act.id} type="button" className="af-agenda-toggle"
            onClick={() => linkAgendaSelection(item, linkFor(candidate, true))}>
            <span>{candidate.act.band} · {format.format(new Date(candidate.day + 'T00:00:00Z'))} · {candidate.act.start}–{candidate.act.end} · {candidate.act.stage}
              {!candidate.verified && <small>{labels.uncertain}</small>}</span>
          </button>)}
        </div>}
      </div>
      <button type="button" className="af-agenda-remove" aria-pressed="true" aria-label={`${labels.remove}: ${item.name} · ${item.festival}`}
        title={labels.remove} onClick={() => removeAgendaAppearance(item)}><CalendarCheck size={20} aria-hidden="true" /></button>
      {directory && current && !item.cancelled && !item.unavailable &&
        <BandFollowButton compact language={language} name={record?.fields.displayName ?? item.name}
          directory={directory} artistId={record?.id}
          reference={{ kind: 'announced', editionId: item.editionId, name: current.name, url: current.url }} />}
      {candidate && <SpotifyReviewLink candidate={candidate} language={language} compact />}
    </li>})}</ul>
  </section>)}{detail && <AnnouncedBandDetail band={detail.band} festival={detail.item.festival} editionId={detail.item.editionId} language={language} candidate={detail.candidate} onClose={() => setDetail(undefined)} />}</>;
}
