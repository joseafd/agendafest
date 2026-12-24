import type { FestivalNews } from '../components/FestivalNewsPanel';
import type { Language } from '../utils/translations';

// Official sources reviewed on 22 December 2026. Prefer a current complete monitored snapshot.
const leyendas: FestivalNews = {
  items: [
    { title: 'BUS LANZADERA ALICANTE – VILLENA – ALICANTE 2027', url: 'https://www.leyendasdelrockfestival.com/bus-lanzadera-alicante-villena-alicante-2027/', date: '2026-12-15', image: 'https://www.leyendasdelrockfestival.com/wp-content/uploads/2026/12/Grafica-Lanzadera-Leyen-240x300.png' },
    { title: 'CARTEL COMPLETO LEYENDAS DEL ROCK 2027', url: 'https://www.leyendasdelrockfestival.com/cartel-completo-leyendas-del-rock-2027/', date: '2026-12-01', image: 'https://www.leyendasdelrockfestival.com/wp-content/uploads/2026/12/Leyendas-Final-Poster-240x300.png' },
    { title: 'Vuelve el Tour de Latinoamérica de Leyendas Del Rock 2027', url: 'https://www.leyendasdelrockfestival.com/vuelve-el-tour-de-latinoamerica-de-leyendas-del-rock-2027/', date: '2026-11-26', image: 'https://www.leyendasdelrockfestival.com/wp-content/uploads/2026/11/LDR-2027-graficas-240x300.png' },
  ],
  archive: { title: '', url: 'https://www.leyendasdelrockfestival.com/noticias/' },
  reviewedOn: '2026-12-22',
  status: 'ready',
};

const zTitle = { es: 'Cartel oficial 2027 por días y escenarios', en: 'Official 2027 lineup by day and stage', fr: 'Programmation officielle 2027 par jour et scène' };
const zInstallments = { es: 'Compra a plazos anunciada por Z! Live', en: 'Instalment purchases announced by Z! Live', fr: 'Paiement en plusieurs fois annoncé par Z! Live' };

export function reviewedFestivalNews(editionId: string, language: Language): FestivalNews | undefined {
  if (editionId === 'leyendas-del-rock-2027') return leyendas;
  // Z! Live has no verifiable dated news archive; link the actual official programme, not an invented news article.
  if (editionId === 'z-live-2027') return {
    items: [
      { title: zInstallments[language], url: 'https://my.weezevent.com/z-live-2027' },
      { title: zTitle[language], url: 'https://zliverock.com/wp-content/uploads/escenarios_zlive_1350_1080-1.jpg' },
    ],
    archiveUnavailable: true,
    reviewedOn: '2026-12-24',
    status: 'ready',
  };
}
