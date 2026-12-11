import { useId } from 'react';
import { ChevronDown } from 'lucide-react';

export function BandMultiFilter({ label, all, clear, options, selected, onChange }: {
  label: string; all: string; clear: string; options: [string, string][]; selected: string[]; onChange: (values: string[]) => void;
}) {
  const id = useId();
  return <div className="af-band-filter">
    <span id={id}>{label}</span>
    <details>
      <summary aria-labelledby={id + ' ' + id + '-count'}>
        <span id={id + '-count'}>{selected.length ? selected.length : all}</span><ChevronDown size={16} aria-hidden="true" />
      </summary>
      <div className="af-band-filter-options" role="group" aria-labelledby={id}>
        {options.map(([key, text]) => <label key={key}>
          <input type="checkbox" checked={selected.includes(key)} onChange={event => {
            onChange(event.target.checked ? [...selected, key] : selected.filter(item => item !== key));
          }} /><span>{text}</span>
        </label>)}
        {!!selected.length && <button className="af-my-bands-text" type="button" onClick={() => onChange([])}>{clear}</button>}
      </div>
    </details>
  </div>;
}
