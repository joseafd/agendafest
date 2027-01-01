import {usePlans} from './MeetingAgenda';
import {Meetings} from './Meetings';
import type { FestivalEdition } from '../data/festivalData';
import { SocialPanel } from './SocialPanel';
import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { clearFriend, friendUrl, friendsRequest, pendingFriend, state, type FriendAction, type FriendsData } from '../services/pilotAccount';
import { platform } from '../services/platform';
import type { Language } from '../utils/translations';
import { pillarCopy } from './AppShell';
import './PilotFriends.css';

const labels={
  es:{login:'Acceder a mi cuenta',invite:'Crear invitación',accept:'Aceptar',reject:'Rechazar',remove:'Eliminar amistad',cancel:'Cancelar',revoke:'Revocar',share:'Compartir enlace',copied:'Enlace copiado',pending:'Invitaciones pendientes',refresh:'Actualizar',empty:'Todavía no tienes amigos en AgendaFest.',privacy:'La amistad muestra tu alias. Solo compartes tu agenda con quien elijas en cada edición.',warning:'Envía el enlace solo a la persona elegida. Es de un solo uso y caduca en 48 horas.',error:'No se pudo completar la operación. Comprueba tu conexión y actualiza la lista.',invalid:'Esta invitación ya no está disponible para esta cuenta.',from:'Invitación de',until:'Caduca',confirm:'También se retirarán los permisos de agenda de ambos.',you:'Tu alias',back:'Volver a Mis amigos'},
  en:{login:'Sign in',invite:'Create invitation',accept:'Accept',reject:'Decline',remove:'Remove friend',cancel:'Cancel',revoke:'Revoke',share:'Share link',copied:'Link copied',pending:'Pending invitations',refresh:'Refresh',empty:'No friends on AgendaFest yet.',privacy:'Friends see your alias. You choose who sees your schedule for each edition.',warning:'Send the link only to the intended person. It works once and expires in 48 hours.',error:'Could not complete the request. Check your connection and refresh.',invalid:'This invitation is unavailable for this account.',from:'Invitation from',until:'Expires',confirm:'Both schedule permissions will also be removed.',you:'Your alias',back:'Back to friends'},
  fr:{login:'Se connecter',invite:'Créer une invitation',accept:'Accepter',reject:'Refuser',remove:'Retirer cet ami',cancel:'Annuler',revoke:'Révoquer',share:'Partager le lien',copied:'Lien copié',pending:'Invitations en attente',refresh:'Actualiser',empty:'Pas encore d’amis sur AgendaFest.',privacy:'Vos amis voient votre alias. Vous choisissez qui voit votre agenda pour chaque édition.',warning:'Envoyez le lien uniquement à la personne choisie. Il est à usage unique et expire dans 48 heures.',error:'Échec de la demande. Vérifiez la connexion et actualisez.',invalid:'Cette invitation est indisponible pour ce compte.',from:'Invitation de',until:'Expire le',confirm:'Les autorisations des deux agendas seront aussi retirées.',you:'Votre alias',back:'Retour aux amis'}
};

export function PilotFriends({language,editions}:{language:Language;editions?:FestivalEdition[]}) {
  const t=labels[language];
  const signed=!!state().email;
  const plans=usePlans(signed&&!!editions?.length);
  const [data,setData]=useState<FriendsData>();
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [remove,setRemove]=useState('');
  const serial=useRef(0);
  async function run(action:FriendAction,value?:string) {
    const id=++serial.current;
    setBusy(true);
    setMessage('');
    setRemove('');
    try {
      const result=await friendsRequest(action,value);
      if (id!==serial.current) return;
      if (!result || action==='aceptar' || action==='rechazar') clearFriend();
      if (!result) setMessage(t.invalid);
      setData(result??undefined);
    } catch {
      if (id===serial.current) setMessage(t.error);
    } finally {
      if (id===serial.current) setBusy(false);
    }
  }
  function refresh() {
    const token=pendingFriend();
    void run(token?'ver':'lista',token||undefined);
  }
  useEffect(()=>{
    if (signed) refresh();
    return ()=>{serial.current++;};
  },[signed]);
  const url=data?.token?friendUrl(data.token):'';
  return <section className="af-friends" aria-labelledby="af-personal-friends-title">
    <h1 className="af-pillar-page-title" id="af-personal-friends-title">{pillarCopy[language].friends[1]}</h1>
    <div className="af-pillar-panel">
      {data && <strong>{t.you} · {data.self}</strong>}
      <p>{t.privacy}</p>
      {signed&&editions?.length?<Meetings key={serial.current} editions={editions} language={language}/>:null}
      {!signed ? <button onClick={()=>window.dispatchEvent(new Event('af-open-account'))}>{t.login}</button> :
      <fieldset disabled={busy} aria-busy={busy}>
        {!data&&message&&plans.items.length>0&&editions?.length?<SocialPanel plans={plans} editions={editions} language={language} refresh={refresh}/>:null}
        {data?.preview && <article>
          <h2>{t.from} {data.preview}</h2>
          <button onClick={()=>run('aceptar',pendingFriend())}>{t.accept}</button>
          <button className="secondary" onClick={()=>run('rechazar',pendingFriend())}>{t.reject}</button>
        </article>}
        {data && !data.preview && <>
          <button onClick={()=>run('crear')}>{t.invite}</button>
          {url && <article>
            <p>{t.warning} · {data.created?.slice(0,6)}</p>
            <QRCodeSVG value={url} size={188} marginSize={4} title={t.share}/>
            <input aria-label={t.share} value={url} readOnly onFocus={e=>e.target.select()}/>
            <button onClick={async()=>{
              const result=await platform.share({url});
              if(result==='copied') setMessage(t.copied);
              if(result==='unavailable') setMessage(t.error);
            }}>{t.share}</button>
          </article>}
          {editions?.length ? <SocialPanel plans={plans} key={serial.current} editions={editions} language={language} refresh={refresh}/> : null}
          {!editions?.length && !data.friends.length && <p>{t.empty}</p>}
          {!editions?.length && data.friends.map(f=><article key={f.id}>
            <strong>{f.alias}</strong>
            {remove===f.id ? <>
              <p>{t.confirm}</p>
              <button onClick={()=>run('eliminar',f.id)}>{t.remove}</button>
              <button className="secondary" onClick={()=>setRemove('')}>{t.cancel}</button>
            </>:<button className="secondary" onClick={()=>setRemove(f.id)}>{t.remove}</button>}
          </article>)}
          {!!data.pending.length && <h2>{t.pending}</h2>}
          {data.pending.map(i=><article key={i.id}>
            <span>{i.id.slice(0,6)} · {t.until} {new Date(i.expires).toLocaleString(language)}</span>
            <button className="secondary" onClick={()=>run('revocar',i.id)}>{t.revoke}</button>
          </article>)}
        </>}
        <button className="secondary" onClick={refresh}>{t.refresh}</button>
        {pendingFriend() && <button className="secondary" onClick={()=>{clearFriend();refresh();}}>{t.back}</button>}
      </fieldset>}
      <p role="status">{message}</p>
    </div>
  </section>;
}
