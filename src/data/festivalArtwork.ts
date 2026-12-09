export interface FestivalArtwork {
  image: string;
  small?: string;
  source: string;
  kind: 'poster' | 'artwork';
}

const artwork: Record<string, FestivalArtwork> = {
  'resurrection-fest-2027': {
    image: 'https://www.resurrectionfest.es/wp-content/uploads/2026/11/RF27-Cartel-Logos-v6-Post-HI-768x960.jpg',
    small: 'https://www.resurrectionfest.es/wp-content/uploads/2026/11/RF27-Cartel-Logos-v6-Post-HI-240x300.jpg',
    source: 'https://www.resurrectionfest.es/artistas/', kind: 'poster',
  },
  'graspop-metal-meeting-2027': {
    image: 'https://www.graspop.be/media/cache/default_history/upload/media/default/22aa/1a/ada5f9b03a4a3edeebc697eafb9fdbd409ad0fb7.webp',
    small: 'https://www.graspop.be/assets/website/components/header/logo-date.33110fee.webp',
    source: 'https://www.graspop.be/en/line-up/poster', kind: 'poster',
  },
  'hellfest-2027': {
    image: 'https://hellfest-bucket.fra1.digitaloceanspaces.com/medium_FULL_LINE_UP_ABSOLUTE_EDITION_2027_2160x2880px_1_26e79b64d6.jpg',
    small: 'https://hellfest-bucket.fra1.digitaloceanspaces.com/small_FULL_LINE_UP_ABSOLUTE_EDITION_2027_2160x2880px_1_26e79b64d6.jpg',
    source: 'https://hellfest.fr/', kind: 'poster',
  },
  'roadburn-2027': {
    image: 'https://roadburn.com/wp-content/uploads/2026/11/Malleus4RB_1080x1350_CX-350x438.jpg',
    small: 'https://roadburn.com/wp-content/uploads/2026/11/Malleus4RB_1080x1350_CX-240x300.jpg',
    source: 'https://roadburn.com/the-second-panel-of-malleus-triptych/', kind: 'artwork',
  },
};

export const getFestivalArtwork = (editionId: string): FestivalArtwork | undefined => Object.hasOwn(artwork, editionId) ? artwork[editionId] : undefined;
