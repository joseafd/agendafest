import { ChevronRight, Heart } from 'lucide-react';

interface HomeSavedEmptyProps {
  message: string;
  action: string;
  onAction: () => void;
}

export function HomeSavedEmpty({ message, action, onAction }: HomeSavedEmptyProps) {
  return <div className="af-home-saved-empty">
    <Heart size={20} aria-hidden="true" />
    <p>{message}</p>
    <button type="button" className="af-text-button af-home-saved-action" onClick={onAction}>
      {action}<ChevronRight size={17} aria-hidden="true" />
    </button>
  </div>;
}
