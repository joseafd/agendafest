// Read-only live Studio preview diagnostic; prints counts, never credentials,
// image URLs, directory records, or any result for publication.
const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const { previewFestivalIntake } = require('./festival-catalog');
const { createSpotifyIntakeReviewer } = require('./catalog-spotify-photos');
const { readSnapshot } = require('./artist-directory-storage');
const { reviewIntakeIdentities } = require('./artist-directory');
const { reviewIntakeQuality } = require('./artist-quality');
const { isSpotifyConfigured, findSpotifyArtistCandidates } = require('./spotify');

async function main() {
  const url = process.argv[2];
  if (!url) throw new Error('Uso: node importador/review-intake.cjs URL_OFICIAL');
  const directory = readSnapshot(path.join(__dirname, '../src/data/artistProfiles.json')).data.artists;
  const review = createSpotifyIntakeReviewer();
  const result = await previewFestivalIntake(url, { checkCompleteness: true,
    identityReview: (edition, options) => reviewIntakeIdentities(edition, directory, options),
    qualityReview: (edition, identities, photos) => reviewIntakeQuality(edition, directory, identities, photos),
    photoReview: (edition, options) => review(edition, directory, { ...options, enabled: isSpotifyConfigured(), search: findSpotifyArtistCandidates }) });
  const { edition, intakeReview, identities, quality, spotifyPhotoReview, officialSiteReview } = result;
  console.log(JSON.stringify({ edition: edition.id, name: edition.name, dates: [edition.startDate, edition.endDate], reviewOnly: !!edition.reviewOnly,
    roster: intakeReview?.roster, news: { status: intakeReview?.news?.status, total: intakeReview?.news?.items?.length },
    identity: identities?.counts ?? 'unavailable', officialSites: officialSiteReview, websiteAccredited: identities?.websiteAccredited, quality: quality?.counts ?? 'unavailable', minimum: quality?.minimum,
    spotify: { configured: isSpotifyConfigured(), coverage: spotifyPhotoReview?.coverage, requests: spotifyPhotoReview?.requests,
      reused: spotifyPhotoReview?.reused, stopped: spotifyPhotoReview?.stopped, unavailable: spotifyPhotoReview?.unavailable ?? false } }, null, 2));
  if (!intakeReview?.roster || !spotifyPhotoReview?.coverage) process.exitCode = 1;
}
main().catch(error => { console.error('Revisión no completada:', error.message); process.exitCode = 1; });
