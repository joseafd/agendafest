import { restartPilot } from '../services/platform';
import { useEffect, useRef, useState } from 'react';
import { pendingFriend, codeEmails, accessError, verifyEmailCode, login, logout, deleteAccount, resolveConflict, state, subscribeAccount, sync } from '../services/pilotAccount';

export function PilotAccount({onClose}:{onClose:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [info,setInfo]=useState(state);
  const [create,setCreate]=useState(false);
  const [codeStep,setCodeStep]=useState(false);
  const [removing,setRemoving]=useState(false);
  const [sent,setSent]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  useEffect(()=>{
    dialog.current?.showModal();
    return subscribeAccount(()=>setInfo(state()));
  },[]);
  return <dialog ref={dialog} onClose={onClose} aria-labelledby="account-title" className="pilot-account">
    <style>{`
      .pilot-account{margin:auto;padding:1.35rem;width:min(92vw,25rem);max-height:85dvh;border:0;border-radius:20px;background:#fff;color:#103439;text-align:left;line-height:1.5}
      .pilot-account::backdrop{background:#042c31a8}
      .pilot-account h2{color:#075e64;font-size:1.35rem;margin:0 0 .75rem}
      .pilot-account p{color:#27464b;overflow-wrap:anywhere;margin:.7rem 0}
      .pilot-account button,.pilot-account input{width:100%;margin:.35rem 0;min-height:46px;font:inherit;border:1px solid #075e64;border-radius:12px;padding:.6rem;color:#075e64;background:white}
      .pilot-account button.primary{background:#075e64;color:white;font-weight:700}
      .pilot-account button:disabled{opacity:.55}
    `}</style>
    <h2 id="account-title">{info.email?'Mi cuenta':create?'Crear cuenta':'Entrar con correo'}</h2>
    {removing && info.email && <form onSubmit={async e=>{
      e.preventDefault();
      if(busy) return;
      const data=new FormData(e.currentTarget);
      setBusy(true);setMessage('');
      try {
        if(!sent){await login(info.email!,false);setSent(true);}
        else await deleteAccount(String(data.get('otp')),String(data.get('confirmation')));
      } catch(error) {
        setMessage(error instanceof Error && error.message==='local-cleanup'
          ? 'Cuenta eliminada. Cierra sesión para borrar los datos de este dispositivo.'
          : 'No se ha podido confirmar la operación. Comprueba la conexión y solicita un código nuevo.');
        setSent(false);
      } finally {setBusy(false);}
    }}>
      <p>Eliminarás permanentemente tu cuenta, favoritos sincronizados, agenda, amistades, permisos y quedadas organizadas. También se borrarán los bloqueos y todas las denuncias que hayas presentado o recibido. Las copias exportadas al calendario y los datos sin cuenta se conservan.</p>
      {sent && <>
        <label>Código reciente del correo<input name="otp" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}"/></label>
        <label>Escribe ELIMINAR<input name="confirmation" required pattern="ELIMINAR" autoComplete="off"/></label>
      </>}
      <button disabled={busy || info.dirty || info.conflict} type="submit">{sent?'Eliminar definitivamente':'Solicitar código para eliminar'}</button>
      {message && <p role="status">{message}</p>}
      <button type="button" disabled={busy} onClick={()=>{setRemoving(false);setSent(false);setMessage('');}}>Cancelar</button>
    </form>}
    {!removing && info.email && <><p>{info.email}</p><p role="status">{info.status}</p>
      {info.conflict ? <><p>La copia que elijas sustituirá a la otra en todos tus dispositivos.</p>
        <button onClick={()=>resolveConflict(false)}>Conservar la de la nube</button>
        <button onClick={()=>resolveConflict(true)}>Conservar la de este dispositivo</button></> :
        <button className="primary" onClick={()=>void sync()}>Sincronizar ahora</button>}
      {info.dirty && <p>Sincroniza los cambios antes de cerrar sesión.</p>}
      {codeEmails && <button disabled={info.dirty || info.conflict || busy} onClick={()=>{setMessage('');setRemoving(true);}}>Eliminar mi cuenta</button>}
      <button disabled={info.dirty} onClick={()=>void logout()}>Cerrar sesión</button></>}
    {!removing && (!info.email || info.status.startsWith('Vuelve')) && <form onSubmit={async e=>{
      e.preventDefault();
      const form=new FormData(e.currentTarget);
      const email=String(form.get('email')).trim();
      setMessage('');
      setBusy(true);
      try {
        if(codeStep){
          await verifyEmailCode(email,String(form.get('code')));
          restartPilot(pendingFriend());
          return;
        }
        await login(email,create);
        setCodeStep(codeEmails);
        setMessage(codeEmails?'Si el correo corresponde a una cuenta válida, recibirás un código. Escríbelo aquí.':'Abre el último enlace en este navegador. Si lees el correo en otra app, copia el enlace sin abrirlo y pégalo en la barra de direcciones de este navegador.');
      } catch(error) {setMessage(accessError(error,codeStep));}
      finally {setBusy(false);}
    }}>
      {!info.email && <p>{create?'Empezarás con la agenda vacía. La selección sin cuenta se conserva aparte.':'Recupera tus festivales, bandas y agenda en este dispositivo.'}</p>}
      {!message && !codeStep && info.status.startsWith('Enlace') && <p>{info.status}</p>}
      <label>Correo electrónico<input name="email" type="email" autoComplete="email" required defaultValue={info.email} readOnly={!!info.email}/></label>
      {codeStep && <label>Código del correo<input name="code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={14} required autoFocus /></label>}
      <button disabled={busy} className="primary">{busy?'Un momento…':codeStep?'Confirmar y entrar':codeEmails?(create?'Crear cuenta y enviar código':'Enviar código de acceso'):(create?'Crear cuenta y enviar enlace':'Enviar enlace de acceso')}</button>
      {message && <p role="status">{message}</p>}
      {codeEmails && <button type="button" disabled={busy} onClick={()=>{setCodeStep(!codeStep);setMessage('');}}>
        {codeStep?'Volver al envío':'Ya tengo un código'}
      </button>}
      {!info.email && !codeStep && <button type="button" disabled={busy} onClick={()=>{setCreate(!create);setMessage('');}}>{create?'Ya tengo cuenta':'Crear una cuenta nueva'}</button>}
    </form>}
    <button disabled={busy} onClick={()=>dialog.current?.close()}>{info.email?'Volver':'Continuar sin cuenta'}</button>
  </dialog>;
}
