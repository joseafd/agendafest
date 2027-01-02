import {invalidateMeetings} from '../services/meetings';
import type {Plans} from './MeetingAgenda';
import {Propose} from './Meetings';
import { FestivalNow } from './FestivalNow';
import { useEffect, useRef, useState } from 'react';
import { accountRequest, friendsRequest } from '../services/pilotAccount';
import { comparePlan, type SocialData, type SharedPlan } from '../services/sharedPlan';
import { readFollowedBands } from '../services/bandFollowing';
import type { FestivalEdition } from '../data/festivalData';
import type { Language } from '../utils/translations';

const copy={
 es:{privacy:'Privacidad · todas las ediciones',attendance:'Mostrar a mis amigos si voy o me interesa',bands:'Mostrar solo bandas en común',edition:'Festival y edición',none:'Sin indicar',voy:'Voy',interesa:'Me interesa',share:'Compartir mi agenda',stop:'Dejar de compartir',private:'Agenda no compartida',only:'Solo coincidencias',shared:'Agenda compartida contigo',empty:'Sin coincidencias',noShows:'Sin actuaciones',missing:'Actuaciones sin identificar',day:'Día por confirmar',all:'Todos los días',block:'Bloquear',unblock:'Desbloquear',report:'Denunciar',remove:'Eliminar amistad',confirm:'Confirmar',cancel:'Cancelar',why:'Motivo',spam:'Spam',acoso:'Acoso',suplantacion:'Suplantación',otro:'Otro',also:'Bloquear también',notice:'Se retirarán los permisos de ambos en todas las ediciones.',warn:'Verá tus selecciones actuales y futuras de esta edición.',done:'Denuncia registrada',error:'No se han podido comprobar los permisos. Pulsa Actualizar con conexión.',friends:'Amigos',match:'En tu agenda',wait:'Comprobando permisos…',noFriends:'Todavía no tienes amigos en AgendaFest.',common:'Bandas en común',manage:'Gestionar amistad',choose:'Mi asistencia',saved:'Guardado',blocked:'Personas bloqueadas'},
 en:{privacy:'Privacy · all editions',attendance:'Show friends if I’m going or interested',bands:'Show only artists in common',edition:'Festival and edition',none:'Not set',voy:'Going',interesa:'Interested',share:'Share my schedule',stop:'Stop sharing',private:'Schedule not shared',only:'Matches only',shared:'Schedule shared with you',empty:'No matches',noShows:'No shows',missing:'Unidentified shows',day:'Day to be confirmed',all:'All days',block:'Block',unblock:'Unblock',report:'Report',remove:'Remove friend',confirm:'Confirm',cancel:'Cancel',why:'Reason',spam:'Spam',acoso:'Harassment',suplantacion:'Impersonation',otro:'Other',also:'Also block',notice:'Both sets of permissions will be removed for all editions.',warn:'They will see current and future selections for this edition.',done:'Report recorded',error:'Could not check permissions. Refresh when online.',friends:'Friends',match:'In your schedule',wait:'Checking permissions…',noFriends:'No friends on AgendaFest yet.',common:'Artists in common',manage:'Manage friendship',choose:'My attendance',saved:'Saved',blocked:'Blocked people'},
 fr:{privacy:'Confidentialité · toutes les éditions',attendance:'Afficher ma participation ou mon intérêt à mes amis',bands:'Afficher uniquement les groupes en commun',edition:'Festival et édition',none:'Non renseigné',voy:'Je participe',interesa:'Ça m’intéresse',share:'Partager mon agenda',stop:'Arrêter le partage',private:'Agenda non partagé',only:'Concerts en commun',shared:'Agenda partagé avec vous',empty:'Aucun concert en commun',noShows:'Aucun concert',missing:'Concerts non identifiés',day:'Jour à confirmer',all:'Tous les jours',block:'Bloquer',unblock:'Débloquer',report:'Signaler',remove:'Retirer cet ami',confirm:'Confirmer',cancel:'Annuler',why:'Motif',spam:'Spam',acoso:'Harcèlement',suplantacion:'Usurpation',otro:'Autre',also:'Bloquer aussi',notice:'Les autorisations mutuelles seront retirées pour toutes les éditions.',warn:'Les choix actuels et futurs de cette édition seront visibles.',done:'Signalement enregistré',error:'Vérification impossible. Actualisez une fois en ligne.',friends:'Amis',match:'Dans votre agenda',wait:'Vérification…',noFriends:'Pas encore d’amis sur AgendaFest.',common:'Groupes en commun',manage:'Gérer cette amitié',choose:'Ma participation',saved:'Enregistré',blocked:'Personnes bloquées'}
};
function editionName({config:c}:FestivalEdition){return c.visibleName.includes(String(c.year))?c.visibleName:c.visibleName+' '+c.year;}

export function SharedList({edition,plan,language}:{edition:FestivalEdition;plan:SharedPlan;language:Language}) {
  const t=copy[language];
  const [only,setOnly]=useState(true);
  const [day,setDay]=useState('*');
  const {rows,missing}=comparePlan(edition,plan);
  const days=[...new Set(rows.map(r=>r.day))];
  const format=(d:string)=>d&&Number.isFinite(Date.parse(d))?new Date(d+'T00:00:00Z').toLocaleDateString(language,{timeZone:'UTC',weekday:'short',day:'numeric',month:'short'}):t.day;
  const visible=rows.filter(r=>(!only||r.match)&&(day==='*'||day===r.day));
  return <section>
    <h3>{t.shared}</h3>
    <label><input type="checkbox" checked={only} onChange={()=>setOnly(!only)}/>{t.only}</label>
    {days.length>1&&<select aria-label={t.all} value={day} onChange={ev=>setDay(ev.target.value)}>
      <option value="*">{t.all}</option>
      {days.map(d=><option key={d} value={d}>{format(d)}</option>)}
    </select>}
    {!visible.length&&<p>{only?t.empty:t.noShows}</p>}
    {visible.map((r,i)=><div key={r.key} className="af-shared-show">
      {visible[i-1]?.day!==r.day&&<h4>{format(r.day)}</h4>}
      <strong>{r.name}</strong> {r.match&&<small>✓ {t.match}</small>}
      <div>{[r.time,r.stage].filter(Boolean).join(' · ')}</div>
    </div>)}
    {missing>0&&<p>{t.missing} · {missing}</p>}
  </section>;
}

type Action='compartir'|'bloquear'|'denunciar'|'eliminar';
const reasons=['acoso','spam','suplantacion','otro'] as const;
export function SocialPanel({editions,language,refresh,plans}:{plans?:Plans;editions:FestivalEdition[];language:Language;refresh:()=>void}) {
  const t=copy[language];
  const today=new Date().toISOString().slice(0,10);
  const ordered=[...editions].sort(({config:a},{config:b})=>Number(a.endDate<today)-Number(b.endDate<today)||a.startDate.localeCompare(b.startDate));
  const [choice,choose]=useState('');
  const edition=ordered.find(e=>e.config.edicionId===choice)??ordered[0];
  const ed=edition.config.edicionId;
  const [data,setData]=useState<SocialData>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  const [notice,setNotice]=useState('');
  const [dialog,setDialog]=useState<{action:Action;id:string}>();
  const [reason,setReason]=useState('');
  const [also,setAlso]=useState(false);
  const seq=useRef(0);
  const writing=useRef(false);
  const display=data?.edition===ed?data:undefined;
  const artistNames=new Map(readFollowedBands().map(b=>[b.artistId??(b.reference.kind==='directory'?b.reference.artistId:''),b.reference.name]));
  function ask(action:Action,id:string){setDialog({action,id});setReason('');setAlso(false);setNotice('');}
  async function send(accion='ver',persona?:string,valor?:string){
    if(writing.current)return;
    const token=++seq.current;
    const write=accion!=='ver';
    writing.current=write;
    if(write){setBusy(true);setDialog(undefined);setNotice('');}
    try {
      if(accion==='eliminar'){
        await friendsRequest('eliminar',persona);
        invalidateMeetings();
        if(token===seq.current)refresh();
        return;
      }
      const result:SocialData=await accountRequest('af_social',{accion,ed,persona,valor});
      if(accion==='bloquear'||accion==='denunciar_bloquear')invalidateMeetings();
      if(token!==seq.current||document.hidden)return;
      if(result.edition!==ed)throw Error('edition');
      setData(result);setError(false);
      if(write)setNotice(accion.startsWith('denunciar')?t.done:t.saved);
    }catch{
      if(token===seq.current){setError(true);setData(undefined);setDialog(undefined);}
    }finally{
      if(write){writing.current=false;setBusy(false);}
    }
  }
  useEffect(()=>{
    function clear(){seq.current++;setData(undefined);setDialog(undefined);}
    function reload(){if(!document.hidden&&!writing.current)void send();}
    function hide(){if(document.hidden)clear();else reload();}
    function offline(){clear();setError(true);}
    reload();
    const timer=window.setInterval(reload,15000);
    window.addEventListener('offline',offline);
    window.addEventListener('online',reload);
    window.addEventListener('focus',reload);
    document.addEventListener('visibilitychange',hide);
    return ()=>{seq.current++;window.clearInterval(timer);window.removeEventListener('offline',offline);window.removeEventListener('online',reload);window.removeEventListener('focus',reload);document.removeEventListener('visibilitychange',hide);};
  },[ed]);
  return <fieldset className="af-social" disabled={busy}>
    <label>{t.edition}
      <select aria-describedby="af-selected-edition" value={ed} onChange={ev=>{seq.current++;choose(ev.target.value);setData(undefined);setDialog(undefined);setError(false);setNotice('');}}>
        {ordered.map(e=><option key={e.config.edicionId} value={e.config.edicionId}>{editionName(e)}</option>)}
      </select>
    </label>
    <strong id="af-selected-edition" style={{display:'block',overflowWrap:'anywhere'}}>{editionName(edition)}</strong>
    <p role="status">{error?t.error:!display?t.wait:notice}</p>
    {!display&&plans?.items.length?<FestivalNow plans={plans} edition={edition} language={language}/>:null}
    {display&&<>
      <details>
        <summary>{t.privacy}</summary>
        <label><input type="checkbox" checked={display.attendanceVisible} onChange={e=>send('asistencia',undefined,e.target.checked?'si':'no')}/>{t.attendance}</label>
        <label><input type="checkbox" checked={display.bandsVisible} onChange={e=>send('bandas',undefined,e.target.checked?'si':'no')}/>{t.bands}</label>
      </details>
      <label>{t.choose}
        <select value={display.attendance??'ninguno'} onChange={e=>send('estado',undefined,e.target.value)}>
          <option value="ninguno">{t.none}</option><option value="voy">{t.voy}</option><option value="interesa">{t.interesa}</option>
        </select>
      </label>
      <Propose key={'meet'+ed} edition={edition} data={display} language={language}/>
      <FestivalNow plans={plans} key={ed} edition={edition} data={display} language={language}/>
      <h2>{t.friends} · {display.friends.length}</h2>
      <p className="af-social-confirm">
        {display.friends.some(f=>f.sharing)
          ? {es:'Tu agenda está compartida con ',en:'Your schedule is shared with ',fr:'Votre programme est partagé avec '}[language] + display.friends.filter(f=>f.sharing).map(f=>f.alias).join(', ')
          : {es:'Solo tú puedes ver tu agenda completa.',en:'Only you can see your full schedule.',fr:'Vous seul voyez votre programme complet.'}[language]}
      </p>
      {!display.friends.length&&<p>{t.noFriends}</p>}
      {display.friends.map(f=>{
        const active=dialog?.id===f.id?dialog.action:undefined;
        const common=f.common.map(id=>artistNames.get(id)).filter(Boolean);
        return <article key={ed+f.id}>
          <h3>{f.alias}</h3>
          {f.attendance&&<p>{t[f.attendance]}</p>}
          {!!common.length&&<p>{t.common} · {common.join(', ')}</p>}
          {f.sharing?<button onClick={()=>send('retirar',f.id)}>{t.stop}</button>:<button onClick={()=>ask('compartir',f.id)}>{t.share}</button>}
          {f.plan?<SharedList edition={edition} plan={f.plan} language={language}/>:<p>{t.private}</p>}
          <details>
            <summary>{t.manage}</summary>
            <button className="secondary" onClick={()=>ask('denunciar',f.id)}>{t.report}</button>
            <button className="secondary" onClick={()=>ask('bloquear',f.id)}>{t.block}</button>
            <button className="secondary" onClick={()=>ask('eliminar',f.id)}>{t.remove}</button>
          </details>
          {active&&<section className="af-social-confirm">
            <strong>{({compartir:t.share,bloquear:t.block,denunciar:t.report,eliminar:t.remove})[active]} · {f.alias}</strong>
            {active==='denunciar'?<>
              <label>{t.why}<select value={reason} onChange={e=>setReason(e.target.value)}><option value="">—</option>{reasons.map(r=><option key={r} value={r}>{t[r]}</option>)}</select></label>
              <label><input type="checkbox" checked={also} onChange={()=>setAlso(!also)}/>{t.also}</label>
              {also&&<p>{t.notice}</p>}
            </>:<p>{active==='compartir'?editionName(edition)+' · '+t.warn:t.notice}</p>}
            <button disabled={active==='denunciar'&&!reason} onClick={()=>send(active==='denunciar'&&also?'denunciar_bloquear':active,f.id,active==='denunciar'?reason:undefined)}>{t.confirm}</button>
            <button className="secondary" onClick={()=>setDialog(undefined)}>{t.cancel}</button>
          </section>}
        </article>;
      })}
      {!!display.blocked.length&&<details><summary>{t.blocked}</summary>
        {display.blocked.map(b=><div key={b.id}>{b.alias} <button className="secondary" onClick={()=>send('desbloquear',b.id)}>{t.unblock}</button></div>)}
      </details>}
    </>}
  </fieldset>;
}
