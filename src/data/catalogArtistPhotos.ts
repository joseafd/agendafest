import type { CatalogArtist } from '../services/festivalCatalog';

export interface CatalogArtistPhoto {
  file: string;
  width: number;
  height: number;
  author: string;
  source: string;
  licenseName: string;
  license: string;
}

// Reviewed editorial associations, never populated by matching artist names alone.
const graspopPhotos = new Map<string, CatalogArtistPhoto & { name: string }>([
  ['https://www.graspop.be/en/bands/arch-enemy', {
    name: 'Arch Enemy', file: 'graspop-arch-enemy-v1.jpg', width: 330, height: 495,
    author: 'Sven Mandel',
    source: 'https://commons.wikimedia.org/wiki/File:Arch_Enemy_-_2023175213234_2023-06-24_Alpen_Flair_-_Sven_-_1D_X_MK_II_-_1567_-_AK8I6082.jpg',
    licenseName: 'CC BY-SA 4.0', license: 'https://creativecommons.org/licenses/by-sa/4.0/',
  }],
  ['https://www.graspop.be/en/bands/converge', {
    name: 'Converge', file: 'graspop-converge-v1.jpg', width: 250, height: 333,
    author: 'Frenkieb / Francis', source: 'https://commons.wikimedia.org/wiki/File:Jacob_Bannon_of_Converge.jpg',
    licenseName: 'CC BY 2.0', license: 'https://creativecommons.org/licenses/by/2.0/',
  }],
  ['https://www.graspop.be/en/bands/helloween', {
    name: 'Helloween', file: 'graspop-helloween-v1.jpg', width: 330, height: 220,
    author: 'dr_zoidberg', source: 'https://commons.wikimedia.org/wiki/File:Helloween_(28459152767).jpg',
    licenseName: 'CC BY-SA 2.0', license: 'https://creativecommons.org/licenses/by-sa/2.0/',
  }],
  ['https://www.graspop.be/en/bands/orbit-culture', {
    name: 'Orbit Culture', file: 'graspop-orbit-culture-v1.jpg', width: 250, height: 312,
    author: 'Birgit Fostervold', source: 'https://commons.wikimedia.org/wiki/File:Niklas_Karlsson-Orbit_Culture_2025-6.jpg',
    licenseName: 'CC BY-SA 4.0', license: 'https://creativecommons.org/licenses/by-sa/4.0/',
  }],
]);

export function getCatalogArtistPhoto(editionId: string, artist: CatalogArtist): CatalogArtistPhoto | undefined {
  if (editionId !== 'graspop-metal-meeting-2027') return;
  const photo = graspopPhotos.get(artist.url);
  if (photo?.name === artist.name) return photo;
}
