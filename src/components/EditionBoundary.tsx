import { Component, type ReactNode } from 'react';
import type { Language } from '../utils/translations';
import './EditionBoundary.css';

const messages = {
  es: ['No se pudo abrir la ficha', 'Si estás sin conexión, vuelve a intentarlo cuando tengas cobertura. Tu agenda sigue guardada.', 'Volver a Mi agenda', 'Reintentar'],
  en: ['Could not open this festival', 'If you are offline, try again when you reconnect. Your schedule is still saved.', 'Back to My schedule', 'Retry'],
  fr: ['Impossible d’ouvrir cette fiche', 'Si vous êtes hors ligne, réessayez une fois la connexion rétablie. Votre agenda reste enregistré.', 'Revenir à Mon agenda', 'Réessayer'],
};

type Props = { children: ReactNode; language: Language; onAgenda: () => void; onRetry: () => void };

// Keep the app shell and the already loaded personal views mounted on a chunk failure.
export class EditionBoundary extends Component<Props> {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  render() {
    if (!this.state.failed) return this.props.children;
    const [title, body, agenda, retry] = messages[this.props.language];
    return <section className="af-edition-error" role="alert">
      <h1>{title}</h1>
      <p>{body}</p>
      <button type="button" onClick={this.props.onAgenda}>{agenda}</button>
      <button type="button" onClick={this.props.onRetry}>{retry}</button>
    </section>;
  }
}
