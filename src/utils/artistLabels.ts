import { artistSearchKey } from '../data/artistIdentity.mjs';
export { artistSearchKey } from '../data/artistIdentity.mjs';
export * from '../data/artistTaxonomy.mjs';

export const artistInitial = (name: string) => /^[a-z]/.exec(artistSearchKey(name))?.[0].toUpperCase() ?? '#';
