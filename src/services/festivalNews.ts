import { createContext } from 'react';
import { newsPilotEditions, readOfficialNews } from '../data/festivalNewsSources.mjs';
import type { NewsEditionSource, OfficialFestivalNews } from '../data/festivalNewsSources.mjs';
import { storage } from './storage';

const cacheKey = 'af_festival_news_v1';

export const FestivalNewsContext = createContext<ReadonlyMap<string, OfficialFestivalNews>>(new Map());

export function readFestivalNews(raw: unknown, editions: readonly NewsEditionSource[]) {
  const news = new Map<string, OfficialFestivalNews>();
  if (!Array.isArray(raw) || raw.length > 1002) return news;
  const byId = new Map([...newsPilotEditions, ...editions].map(edition => [edition.id, edition]));
  for (const candidate of raw) {
    const edition = candidate && typeof candidate.editionId === 'string' && byId.get(candidate.editionId);
    const valid = edition && readOfficialNews(candidate, edition);
    if (valid && (!news.has(valid.editionId) || Date.parse(news.get(valid.editionId)!.checkedAt) < Date.parse(valid.checkedAt))) news.set(valid.editionId, valid);
  }
  return news;
}

export const getInitialFestivalNews = (editions: readonly NewsEditionSource[]) =>
  readFestivalNews(storage.getJson(cacheKey, []), editions);

export function cacheFestivalNews(raw: unknown, editions: readonly NewsEditionSource[]) {
  const news = getInitialFestivalNews(editions);
  for (const [id, snapshot] of readFestivalNews(raw, editions)) {
    const old = news.get(id);
    if (!old || (Date.parse(snapshot.checkedAt) > Date.parse(old.checkedAt) && snapshot.items.length >= old.items.length)) news.set(id, snapshot);
  }
  if (news.size) storage.setJson(cacheKey, [...news.values()]);
  return news;
}
