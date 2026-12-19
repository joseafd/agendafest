import type { Language } from '../utils/translations';
import './LanguageFlag.css';

// Local graphical icons: Windows fonts may render flag emoji as country codes.
export function LanguageFlag({ language }: { language: Language }) {
  return <span aria-hidden="true" className={`af-language-flag af-language-flag--${language}`} />;
}
