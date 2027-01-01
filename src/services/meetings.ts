import {accountRequest,meetingKey} from './pilotAccount';
import {storage} from './storage';

export type Answer='voy'|'tarde'|'no_puedo';
export type Meeting={
 id:string; edition:string; time:string; minutes:number; place:string; note:string|null;
 act:string|null; anchor:string|null; owner:boolean; host:string; answer:Answer|null;
 responses:{alias:string;answer:Answer|null}[]|null;
};
type Snapshot={items:Meeting[];at:number;pending:Record<string,Answer>};
export function readMeetings():Snapshot{
 const key=meetingKey();
 const empty={items:[],at:0,pending:{}};
 return key?storage.getJson<Snapshot>(key,empty):empty;
}
export function occupied(q:Meeting){
 return q.owner||q.answer==='voy'||q.answer==='tarde';
}
export function slot(q:Meeting){
 const start=Date.parse(q.time);
 return {start,end:start+q.minutes*60000};
}
export function updateMeetings(action:'ver'|'crear'|'retirar'|'responder'='ver',data:Record<string,unknown>={}){
 const key=meetingKey();
 async function run(){
   if(!key||key!==meetingKey())throw Error('401');
   const cache=readMeetings();
   function save(){
     if(!key||key!==meetingKey()||!storage.setJson(key,cache))throw Error('storage');
     window.dispatchEvent(new Event('af-meetings'));
   }
   if(action==='responder'){
     if(!cache.items.some(q=>q.id===data.id&&!q.owner))throw Error('missing');
     cache.pending[String(data.id)]=data.answer as Answer;
     save();
   }
   if(!navigator.onLine){
     if(action==='crear'||action==='retirar')throw Error('offline');
     return;
   }
   async function request(accion:string,datos:object){
     if(key!==meetingKey())throw Error('401');
     const items=await accountRequest('af_quedadas',{accion,datos});
     if(!Array.isArray(items))throw Error('invalid');
     cache.items=items;
     cache.at=Date.now();
     for(const id of Object.keys(cache.pending)){
       if(!cache.items.some(q=>q.id===id&&!q.owner&&q.answer!==cache.pending[id]))delete cache.pending[id];
     }
     save();
   }
   try{
     if(action==='responder')await request('ver',{});
     else await request(action,data);
     for(const [id,answer] of Object.entries(cache.pending)){
       if(cache.pending[id])await request('responder',{id,answer});
     }
   }catch(error){
     if(error instanceof Error&&['401','403'].includes(error.message)&&key===meetingKey()){
       storage.remove(key);
       window.dispatchEvent(new Event('af-meetings'));
     }
     throw error;
   }
 }
 return navigator.locks?navigator.locks.request('af-meeting-sync',run):run();
}
