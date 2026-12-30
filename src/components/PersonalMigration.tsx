import { useEffect, useState } from 'react';
import type { FestivalEdition } from '../data/festivalData';
import { announcedAgendaKey, agendaSelectionKey, decodeAnnouncedAgenda } from '../services/agendaSelections';
import { bandReferenceKey, followedBandsKey, parseFollowedBands } from '../services/bandFollowing';
import { previewPersonalImport } from '../services/personalImport';
import { openPersonalStore, readPersonalStore, updatePersonalStore } from '../services/personalStore';
import { importOnce, personalKey, resolve, selection, type PersonalItem, type Replica } from '../services/personalSync';
import './PersonalMigration.css';

const account = 'test:personal-copy';
const example = 'test:conflicts';
const device = 'browser';
const groups = {
  festival: 'Festivales', edition: 'Ediciones', preferred: 'Festival preferido',
  band: 'Bandas', act: 'Conciertos con horario', announcement: 'Conciertos anunciados',
  attendance: 'Asistencia',
};
type Preview = ReturnType<typeof previewPersonalImport>;
type Props = { editions: FestivalEdition[]; close: () => void };

function labels(editions: FestivalEdition[], preview?: Preview) {
  const names = new Map<string, string>();
  for (const { config, days } of editions) {
    names.set(config.edicionId, config.visibleName);
    names.set(config.festivalId, config.festivalName);
    for (const day of days) for (const act of day.acts) {
      names.set(personalKey({ kind: 'act', edition: config.edicionId, id: act.id }), act.band);
    }
  }
  for (const { reference } of parseFollowedBands(preview?.raw[followedBandsKey] ?? null)) {
    names.set(bandReferenceKey(reference), reference.name);
  }
  for (const item of decodeAnnouncedAgenda(preview?.raw[announcedAgendaKey] ?? null) ?? []) {
    names.set(agendaSelectionKey(item), item.name);
  }
  const name = (id: string) => names.get(id) ?? id;
  return (item: PersonalItem | string) => typeof item === 'string' ? name(item)
    : 'edition' in item ? (names.get(personalKey(item)) ?? name(item.id)) + ' · ' + name(item.edition)
    : name(item.id);
}

function seedExample(state: Replica) {
  if (state.rows.size) return;
  const visit: PersonalItem = { kind: 'attendance', id: 'Festival de ejemplo', choice: 'going' };
  const act: PersonalItem = { kind: 'act', edition: 'Festival de ejemplo', id: 'Concierto del sábado' };
  for (const item of [visit, act]) {
    const key = personalKey(item);
    state.rows.set(key, { key, version: 2, value: item.kind === 'act' ? null : { ...visit, choice: 'interested' } });
    state.conflicts.set(key, item);
  }
}

function describe(item: PersonalItem | null, label: ReturnType<typeof labels>) {
  if (!item) return 'Eliminado';
  if (item.kind === 'attendance') return item.choice === 'going' ? 'Voy' : 'Me interesa';
  return item.kind === 'preferred' ? label(item) : 'Guardado';
}

function fingerprint(state: Replica, key: string) {
  return JSON.stringify([state.rows.get(key), state.conflicts.get(key)]);
}

async function withStore<T>(action: (db: IDBDatabase) => Promise<T>) {
  const db = await openPersonalStore(window.indexedDB);
  try { return await action(db); } finally { db.close(); }
}

export default function PersonalMigration({ editions, close }: Props) {
  const [state, setState] = useState<Replica>();
  const [preview, setPreview] = useState<Preview>();
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [revision, refresh] = useState(0);
  const [demo, setDemo] = useState(false);
  const user = demo ? example : account;

  useEffect(() => {
    let active = true;
    setBusy(true);
    setConfirmed(false);
    setState(undefined);
    setPreview(undefined);
    setError('');
    withStore(db => demo ? updatePersonalStore(db, user, device, seedExample)
      : readPersonalStore(db, user, device)).then(current => {
      if (!active) return;
      if (!demo && !current.backup) {
        setPreview(previewPersonalImport(new Map(editions.map(({ config }) => [config.edicionId, config.festivalId]))));
      }
      setState(current);
    }).catch(() => {
      if (active) setError('No se pudieron leer los datos. Comprueba el almacenamiento del navegador.');
    }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [demo, editions, revision, user]);

  async function save(change: (next: Replica) => void) {
    setBusy(true);
    setError('');
    try {
      const current = await withStore(async db => {
        const written = await updatePersonalStore(db, user, device, change);
        const saved = await readPersonalStore(db, user, device);
        const content = (s: Replica) => JSON.stringify([s.backup, s.pending, [...s.rows], [...s.conflicts]]);
        if (content(written) !== content(saved)) throw Error('Readback failed');
        return saved;
      });
      setState(current);
      setPreview(undefined);
    } catch (reason) {
      setError(reason instanceof Error && reason.message === 'stale'
        ? 'Los datos han cambiado. Vuelve a revisarlos antes de elegir.'
        : 'No se pudo verificar la copia local. Los originales siguen intactos.');
    } finally { setBusy(false); }
  }

  const label = labels(editions, preview);
  return <section className="pm-review" aria-label="Revisión de datos" aria-busy={busy}>
    <strong>Prueba local · Sin envíos</strong>
    <h2>{demo ? 'Comparar dispositivos' : 'Tus datos en este navegador'}</h2>
    {busy && <p role="status">Comprobando datos…</p>}
    {error ? <><p role="alert">{error}</p>
      <button onClick={() => refresh(revision + 1)}>Volver a revisar</button></> :
    state && <>
      {preview && <>
        <p>Destino · Perfil de prueba en este navegador. La copia incluye un respaldo de los datos de origen, incluso los pendientes de revisión.</p>
        <h3>{preview.items.length ? preview.items.length + ' elementos para copiar' : 'Sin selecciones para copiar'}</h3>
        {Object.entries(groups).map(([kind, title]) => {
          const items = preview.items.filter(item => item.kind === kind);
          return items.length > 0 && <details key={kind}><summary>{title} ({items.length})</summary>
            <ul>{items.map(item => <li key={personalKey(item)}>{label(item)}</li>)}</ul></details>;
        })}
        {!!preview.review.length && <details open><summary>Pendientes de revisión ({preview.review.length})</summary>
          <p>Estas referencias requieren revisión. No se añadirán automáticamente como nuevas preferencias.</p>
          <ul>{preview.review.map((id, i) => <li key={i}>{label(id)}</li>)}</ul></details>}
        {!!preview.items.length && <>
          <label><input type="checkbox" checked={confirmed} disabled={busy}
            onChange={event => setConfirmed(event.target.checked)} /> Estos datos son míos</label>
          <button disabled={!confirmed || busy} onClick={() => save(next => {
            const latest = previewPersonalImport(new Map(editions.map(({ config }) => [config.edicionId, config.festivalId])));
            if (next.backup || JSON.stringify(latest) !== JSON.stringify(preview)) throw Error('stale');
            importOnce(next, latest);
          })}>Guardar copia local</button>
        </>}
      </>}
      {state.backup && <p role="status">Copia local verificada · {selection(state).length} elementos. Tu agenda original sigue intacta.</p>}
      {demo && <p>Ejemplo ficticio e independiente de tu agenda. Las decisiones se guardan en este navegador.</p>}
      {(demo || !!state.conflicts.size) && <h3 aria-live="polite">{state.conflicts.size
        ? 'Diferencias pendientes · ' + state.conflicts.size : 'Todas las diferencias resueltas'}</h3>}
      {demo && !state.conflicts.size && <>
        <ul>{[...state.rows.keys()].map(key => {
          const chosen = selection(state).find(item => personalKey(item) === key);
          return <li key={key}>{chosen ? label(chosen) + ' · ' + describe(chosen, label) : 'Concierto del sábado · Eliminado'}</li>;
        })}</ul>
        <button disabled={busy} onClick={() => save(next => {
          if (next.user !== example || next.conflicts.size) throw Error('stale');
          next.rows.clear();
          next.pending = [];
          seedExample(next);
        })}>Repetir ejemplo</button>
      </>}
      {[...state.conflicts].map(([key, local]) => {
        const remote = state.rows.get(key)?.value ?? null;
        const item = local ?? remote;
        if (!item) return null;
        return <fieldset key={key}><legend>{item.kind === 'preferred' ? 'Festival preferido' : label(item)}</legend>
          <p>¿Qué versión quieres conservar?</p>
          {(['local', 'remote'] as const).map(side =>
            <button key={side} disabled={busy} onClick={() => save(next => {
              if (fingerprint(next, key) !== fingerprint(state, key)) throw Error('stale');
              resolve(next, key, side);
            })}>
              {side === 'local' ? 'Este dispositivo' : 'Otro dispositivo'} · {describe(side === 'local' ? local : remote, label)}
            </button>)}
        </fieldset>;
      })}
    </>}
    <button className="pm-alt" disabled={busy} onClick={() => setDemo(!demo)}>
      {demo ? 'Volver a mis datos' : 'Probar con dos dispositivos ficticios'}
    </button>
    <button className="pm-alt" disabled={busy} onClick={close}>{preview ? 'Cancelar' : 'Cerrar'}</button>
  </section>;
}
