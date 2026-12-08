interface CatalogFestivalIdentity {
  theme: 'hellfest' | 'graspop';
  photo: string;
  year: number;
  author: string;
  source: string;
  licenseName: string;
  license: string;
}

const identityByFestival = new Map<string, CatalogFestivalIdentity>([
  ['hellfest', {
    theme: 'hellfest', photo: 'hellfest-archive.jpg', year: 2017, author: 'Tilly antoine',
    source: 'https://commons.wikimedia.org/wiki/File:Hellfest_-_Entr%C3%A9e_du_festival_en_2017.jpg',
    licenseName: 'CC BY-SA 4.0', license: 'https://creativecommons.org/licenses/by-sa/4.0/',
  }],
  ['graspop-metal-meeting', {
    theme: 'graspop', photo: 'graspop-archive.jpg', year: 2014, author: 'DirkVE',
    source: 'https://commons.wikimedia.org/wiki/File:Gmm2014_03.jpg',
    licenseName: 'CC BY-SA 3.0', license: 'https://creativecommons.org/licenses/by-sa/3.0/',
  }],
]);

export const getCatalogFestivalIdentity = (festivalId: string) => identityByFestival.get(festivalId);
