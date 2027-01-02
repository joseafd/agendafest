import {createRequire} from 'node:module';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {render,waitFor} from '@testing-library/react';
import {expect,it} from 'vitest';
import {includeAnnouncements} from '../../src/services/studioAnnouncements';
import {AgendaReconciler} from '../../src/components/AgendaReconciler';
import {toggleAgendaAppearance,linkAgendaSelection,readScheduledAgenda,readAnnouncedAgenda} from '../../src/services/agendaSelections';

const load=createRequire(import.meta.url);
const {createStore}=load('../../importador/progressive.js');
const {prepareAnnouncement}=load('../../importador/announcement.js');

it('lleva una baja confirmada desde Studio a la agenda y permite recuperar el pase original',async()=>{
  const root=mkdtempSync(join(tmpdir(),'studio-agenda-'));
  const file=join(root,'announcements.json');
  localStorage.clear();
  try {
    writeFileSync(file,'[]');
    const store=createStore(root);
    const tx={url:'https://example.org/redes',resourceUploads:[]};
    const edition={name:'Ensayo',year:2099};
    const id='ensayo-2099';
    const prepare=(saved:unknown,changes:unknown[]=[])=>prepareAnnouncement(saved,()=>'ensayo',file,changes);
    const catalog=()=>includeAnnouncements([],null,JSON.parse(readFileSync(file,'utf8')));
    prepare(store.save(tx,edition,[]));
    expect(catalog()[0].lineupWatch?.artists).toEqual([]);
    tx.url='https://example.org/cartel';
    const poster=store.save(tx,edition,[{artistName:'Alpha'},{artistName:'Beta'}]);
    prepare(poster);
    const ref={name:'Alpha',editionId:id,url:tx.url,festival:edition.name};
    toggleAgendaAppearance(ref);
    const day='2099-06-08',stage='Norte';
    const dated={...edition,location:'Avilés',timezone:'Europe/Madrid',startDate:day,endDate:day};
    const daily=store.save(tx,dated,poster.lineup.map((r:object)=>({...r,day,stage})));
    prepare(daily);
    expect(catalog()[0].lineupWatch?.artists[0].programme?.date).toBe(day);
    const full=store.save(tx,dated,daily.lineup.map((r:object,i:number)=>({...r,startTime:i?'21:00':'20:00',endTime:i?'22:00':'21:00'})));
    prepare(full);
    const actId=full.lineup[0].appearanceKey;
    linkAgendaSelection(ref,{actId,day,stage,band:ref.name,start:'20:00',end:'21:00',manual:true});
    expect(readScheduledAgenda(id)).toEqual([actId]);
    const removed=store.save(tx,dated,[full.lineup[1]]);
    const before=readFileSync(file,'utf8');
    expect(()=>prepare(removed)).toThrow();
    const event={name:ref.name,url:ref.url,cancelled:true,date:'2026-01-01',source:'https://example.org/baja'};
    expect(()=>prepare(removed,[{...event,source:'https://other.invalid/baja'}])).toThrow();
    expect(readFileSync(file,'utf8')).toBe(before);
    prepare(removed,[event]);
    prepare(removed);
    const page=()=> <AgendaReconciler catalog={catalog()} editions={[]}>{null}</AgendaReconciler>;
    const ui=render(page());
    await waitFor(()=>expect(readAnnouncedAgenda()[0].cancelled).toBe(event.source));
    expect(readScheduledAgenda(id)).toEqual([]);
    const back=store.save(tx,dated,full.lineup);
    expect(()=>prepare(back)).toThrow();
    prepare(back,[{...event,cancelled:false,date:'2026-01-02',source:'https://example.org/vuelta'}]);
    ui.rerender(page());
    await waitFor(()=>expect(readScheduledAgenda(id)).toEqual([actId]));
    expect(readAnnouncedAgenda()).toHaveLength(1);
    ui.unmount();
  } finally {localStorage.clear();rmSync(root,{recursive:true,force:true});}
});

it('Copenhell 2027 · el traslado fuera del festival retira solo el pase anunciado',async()=>{
  const root=mkdtempSync(join(tmpdir(),'studio-copenhell-'));
  const file=join(root,'announcements.json');
  localStorage.clear();
  try {
    writeFileSync(file,'[]');
    const url='https://copenhell.dk/21-nye-bands-klar-til-copenhell-2027-og-1-dagsbilletter-paa-vej/';
    const source='https://copenhell.dk/en/schedule-change-marilyn-manson-moves-to-k-b-hallen-copenhagen/';
    const tx={url,resourceUploads:[]},store=createStore(root),edition={name:'Copenhell',year:2027};
    const name='MARILYN MANSON',other='PARKWAY DRIVE';
    const before=store.save(tx,edition,[{artistName:name},{artistName:other}]);
    prepareAnnouncement(before,()=>'copenhell',file);
    for(const artist of [name,other]) toggleAgendaAppearance({editionId:'copenhell-2027',name:artist,url,festival:edition.name});
    tx.url=source;
    const after=store.save(tx,edition,[before.lineup[1]]);
    expect(()=>prepareAnnouncement(after,()=>'copenhell',file)).toThrow();
    prepareAnnouncement(after,()=>'copenhell',file,[{name,url,source,date:'2026-12-16',cancelled:true}]);
    const catalog=includeAnnouncements([],null,JSON.parse(readFileSync(file,'utf8')));
    expect(catalog[0].lineupWatch?.artists.map(a=>a.name)).toEqual([other]);
    const ui=render(<AgendaReconciler catalog={catalog} editions={[]}>{null}</AgendaReconciler>);
    await waitFor(()=>expect(readAnnouncedAgenda().find(a=>a.name===name)?.cancelled).toBe(source));
    expect(readAnnouncedAgenda().find(a=>a.name===other)).toMatchObject({name:other,url});
    expect(readAnnouncedAgenda().filter(a=>!a.cancelled)).toHaveLength(1);
    ui.unmount();
  } finally {localStorage.clear();rmSync(root,{recursive:true,force:true});}
});
