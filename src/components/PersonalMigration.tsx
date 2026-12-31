import { useEffect, useState } from 'react';
import { runSession, type Action, type Profile } from '../services/sessionTrial';
import { selection, type PersonalItem, type Replica } from '../services/personalSync';
import './PersonalMigration.css';

function describe(item: PersonalItem | null) {
  if (!item) return 'Eliminado';
  if (item.kind === 'attendance') return item.choice === 'going' ? 'Voy' : 'Me interesa';
  return 'Guardado';
}

function Session({ profile, leave }: { profile: Profile; leave: () => void }) {
  const [state, setState] = useState<Replica>();
  const [online, setOnline] = useState(true);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    let active = true;
    runSession(profile, true, 'open').then(current => {
      if (active) setState(current);
    }).catch(() => {
      if (active) setError('No se pudo recuperar el perfil. Comprueba el almacenamiento del navegador.');
    }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [profile]);

  async function apply(action: Action, connected = online) {
    setBusy(true);
    setError('');
    setConfirm(false);
    try {
      const current = await runSession(profile, connected, action);
      if (action === 'clear') return leave();
      setOnline(connected);
      setState(current);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : '';
      setError(message === 'pending' || message === 'stale'
        ? 'Hay cambios pendientes o más recientes. Actualiza el perfil antes de continuar.'
        : 'No se pudo guardar. Comprueba el espacio disponible y vuelve a intentarlo.');
    } finally { setBusy(false); }
  }

  return <>
    <h2>Perfil de {profile}</h2>
    {busy && <p role="status">Comprobando datos…</p>}
    {error && <><p role="alert">{error}</p>
      <button disabled={busy} onClick={() => apply('open')}>Actualizar perfil</button></>}
    {state && !error && <>
      <p role="status">{online ? 'Con conexión simulada' : 'Sin conexión simulada'} · Pendientes de envío: {state.pending.length}</p>
      {selection(state).length ? <ul>{selection(state).map(item =>
        <li key={item.kind}>{item.id} · {describe(item)}</li>)}</ul> : <p>Sin selecciones guardadas</p>}
      {state.conflicts.size > 0 && <h3>Diferencias pendientes · {state.conflicts.size}</h3>}
      {[...state.conflicts].map(([key, local]) => {
        const row = state.rows.get(key)!;
        return <fieldset key={key}><legend>{(local ?? row.value)?.id}</legend>
          <p>¿Qué versión quieres conservar?</p>
          {(['local', 'remote'] as const).map(choice =>
            <button key={choice} disabled={busy} onClick={() => apply({
              key, choice, version: row.version, local: JSON.stringify(local),
            })}>{choice === 'local' ? 'Este dispositivo' : 'Otro dispositivo'} · {describe(choice === 'local' ? local : row.value)}</button>)}
        </fieldset>;
      })}
      {!state.conflicts.size && <button disabled={busy} onClick={() => apply('toggle')}>
        {selection(state).some(item => item.kind === 'act') ? 'Quitar concierto' : 'Guardar concierto'}</button>}
      <button disabled={busy} onClick={() => apply('open', !online)}>
        {online ? 'Simular pérdida de cobertura' : 'Recuperar cobertura'}</button>
      {online && !state.conflicts.size && <button className="pm-alt" disabled={busy}
        onClick={() => apply('differences')}>Simular diferencias entre dispositivos</button>}
      {state.pending.length || state.conflicts.size
        ? <p>Los cambios quedan reservados para este perfil. Resuélvelos y recupera la conexión antes de borrar la copia.</p>
        : confirm ? <>
          <p>Se quitará la copia del dispositivo de {profile}. Al entrar de nuevo se recuperará desde su cuenta simulada.</p>
          <button disabled={busy} onClick={() => apply('clear')}>Confirmar borrado y salir</button>
          <button className="pm-alt" onClick={() => setConfirm(false)}>Cancelar</button>
        </> : <button disabled={busy} className="pm-alt" onClick={() => setConfirm(true)}>Borrar copia del dispositivo</button>}
    </>}
    <button className="pm-alt" onClick={leave}>Cerrar sesión</button>
  </>;
}

export default function SessionTrial({ close }: { close: () => void }) {
  const [profile, setProfile] = useState<Profile>();
  return <section className="pm-review" aria-label="Sesiones de prueba">
    <strong>Prueba local · Sin envíos</strong>
    <p>Perfiles ficticios. La cuenta y el dispositivo se simulan en este navegador.</p>
    {profile ? <Session key={profile} profile={profile} leave={() => setProfile(current => current === profile ? undefined : current)} /> :
      <><h2>Elegir perfil de prueba</h2>
        {(['Ana', 'Luis'] as const).map(name =>
          <button key={name} onClick={() => setProfile(name)}>Entrar como {name}</button>)}
        <button className="pm-alt" onClick={close}>Cerrar</button></>}
  </section>;
}
