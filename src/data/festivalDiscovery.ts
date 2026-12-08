interface FestivalDiscovery {
  country: string;
  region: string;
  genres: string[];
}

// Festival-level metadata is shared by all editions. Artist origin is not venue location.
export const festivalDiscovery: Readonly<Record<string, FestivalDiscovery | undefined>> = {
  roadburn: { country: 'NL', region: 'Noord-Brabant', genres: ['metal', 'rock'] },
  'resurrection-fest': { country: 'ES', region: 'Lugo', genres: ['metal', 'rock', 'hardcore', 'punk'] },
  'leyendas-del-rock': { country: 'ES', region: 'Alicante', genres: ['metal', 'rock'] },
  'zurbaran-fest': { country: 'ES', region: 'Burgos', genres: ['metal', 'rock'] },
  'vendaval-fest': { country: 'ES', region: 'Lugo', genres: ['rock', 'punk'] },
  'rockstadt-extreme-fest': { country: 'RO', region: 'Brașov', genres: ['metal'] },
  'aupa-lumbreiras-the-return': { country: 'ES', region: 'Alicante', genres: ['rock', 'punk', 'hardcore'] },
  'sun-thunder-fest': { country: 'ES', region: 'Málaga', genres: ['metal', 'rock'] },
};
