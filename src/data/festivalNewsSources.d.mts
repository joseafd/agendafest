export interface NewsEditionSource { id: string; festivalId: string; source: string; endDate: string }
export interface OfficialNewsItem { title: string; url: string; date?: string; image?: string }
export interface OfficialFestivalNews { editionId: string; archive: string; checkedAt: string; items: OfficialNewsItem[] }
export const officialNewsArchives: Record<string, string>;
export const newsPilotEditions: NewsEditionSource[];
export function newsArchiveUrl(value: unknown, edition: NewsEditionSource): string;
export function newsArticleUrl(value: unknown, archive: string): string;
export function newsPhotoUrl(value: unknown, archive: string): string;
export function validNewsDate(value: unknown): boolean;
export function readOfficialNews(value: unknown, edition: NewsEditionSource): OfficialFestivalNews | undefined;
