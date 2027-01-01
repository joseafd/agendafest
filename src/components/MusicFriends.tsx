import type {FestivalEdition} from '../data/festivalData';
import {Propose} from './Meetings';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { accountRequest, pilotEnabled, state } from '../services/pilotAccount';
import { agendaSelectionKey, type AgendaReference } from '../services/agendaSelections';
import { currentActId } from '../data/scheduledActAliases';
import type { SocialData } from '../services/sharedPlan';
import type { Language } from '../utils/translations';

export function musicIndex(data:SocialData){
  const map=new Map<string,Set<string>>();
  const ed=data.edition;
  for(const friend of data.friends){
    function add(key:string){
      if(!map.has(key))map.set(key,new Set());
      map.get(key)!.add(friend.alias);
    }
    friend.common.forEach(id=>add('band:'+id));
    const plan=friend.plan;
    if(!plan)continue;
    const ids=new Set(plan.ids.map(id=>currentActId(ed,id)));
    for(const a of plan.announced){
      if(a.inactive)continue;
      if(a.actId)ids.add(currentActId(ed,a.actId));
      const key=agendaSelectionKey({...a,editionId:ed});
      if(key)add('source:'+key);
    }
    for(const a of plan.announced)if(a.inactive&&a.actId)ids.delete(currentActId(ed,a.actId));
    ids.forEach(id=>add('act:'+id));
  }
  return {ed,map};
}
const Proposal=createContext<{edition:FestivalEdition;data:SocialData}|undefined>(undefined);
const Context=createContext<ReturnType<typeof musicIndex>|undefined>(undefined);
export function MusicFriends({edition,children,festival}:{festival?:FestivalEdition;edition?:string|null;children:ReactNode}){
  const [social,save]=useState<SocialData>();
  const [index,set]=useState<ReturnType<typeof musicIndex>>();
  useEffect(()=>{
    if(!edition||!pilotEnabled||!state().email)return;
    let version=0;
    async function read(){
      const id=++version;
      if(document.hidden||!navigator.onLine){set(undefined);return;}
      try{
        const data=await accountRequest('af_social',{accion:'ver',ed:edition});
        if(id===version){set(musicIndex(data));save(data);}
      }catch{if(id===version)set(undefined);}
    }
    void read();
    const timer=setInterval(read,15000);
    window.addEventListener('focus',read);
    window.addEventListener('online',read);
    window.addEventListener('offline',read);
    document.addEventListener('visibilitychange',read);
    return ()=>{version++;clearInterval(timer);window.removeEventListener('focus',read);window.removeEventListener('online',read);window.removeEventListener('offline',read);document.removeEventListener('visibilitychange',read);};
  },[edition]);
  return <Context.Provider value={index?.ed===edition?index:undefined}><Proposal.Provider value={index&&festival&&social&&social.edition===edition?{edition:festival,data:social}:undefined}>{children}</Proposal.Provider></Context.Provider>;
}
export function MusicMatch({id,source,artist,language}:{id?:string;source?:AgendaReference;artist?:string;language:Language}){
  const index=useContext(Context);
  if(!index)return null;
  const {map,ed}=index;
  const shows=map.get(id?'act:'+currentActId(ed,id):source?'source:'+agendaSelectionKey(source):'');
  const fans=artist?map.get('band:'+artist):undefined;
  const labels={es:['En su agenda','También siguen'],fr:['Dans leur agenda','Suivent aussi'],en:['On their schedule','Also following']}[language];
  if(!shows&&!fans)return null;
  return <small style={{display:'block',fontSize:'0.75rem',lineHeight:1.25,overflowWrap:'anywhere'}}>
    {shows&&<span>{labels[0]} · {[...shows].join(', ')}</span>}
    {fans&&<span style={{display:'block'}}>{labels[1]} · {[...fans].join(', ')}</span>}
  </small>;
}

export function MeetAtShow({act,language,ed}:{act?:string;language:Language;ed?:string}){
 const props=useContext(Proposal);
 return props&&(!ed||ed===props.data.edition)?<Propose {...props} language={language} act={act}/>:null;
}
