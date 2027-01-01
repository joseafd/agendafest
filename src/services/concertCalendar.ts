import {occupied,slot,type Meeting} from './meetings';
import type { FestivalEdition } from '../data/festivalData';
import { validVenueAct } from './agendaReconciliation';
import { FAVORITE_REMINDER_MINUTES, getActEndTime, getActStartTime } from './favoriteReminders';

const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
const escapeText = (value: string) => value.replace(/\\/g, '\\\\').replace(/\r\n?|\n/g, '\\n')
  .replace(/[,;]/g, '\\$&').replace(/[\u0000-\u001f\u007f]/g, '');

// RFC 5545 limits content lines to 75 octets, including continuation spaces.
function fold(line: string) {
  let result = '', length = 0;
  for (const char of line) {
    const point = char.codePointAt(0)!;
    const size = point < 128 ? 1 : point < 2048 ? 2 : point < 65536 ? 3 : 4;
    if (length + size > 75) { result += '\r\n '; length = 1; }
    result += char;
    length += size;
  }
  return result;
}

export function concertCalendar(edition: FestivalEdition, selected: readonly string[], now = new Date()) {
  const { config, days } = edition;
  const ids = new Set(selected);
  const events: string[] = [];
  let count = 0;
  for (const day of days) for (const act of day.acts) {
    if (!ids.has(act.id) || !validVenueAct(act, day.id, edition)) continue;
    const start = getActStartTime(act, config.dayEndHour, config.timezone, day.id);
    const end = getActEndTime(act, config.dayEndHour, config.timezone, day.id);
    if (start.getTime() - FAVORITE_REMINDER_MINUTES * 60000 <= now.getTime()) continue;
    ids.delete(act.id);
    const uid = [config.edicionId, act.id].map(encodeURIComponent).join('/');
    const summary = escapeText(act.band + ' · ' + config.visibleName);
    const location = escapeText([act.stage, config.location].filter(Boolean).join(' · '));
    events.push('BEGIN:VEVENT', 'UID:' + uid + '@agendafest.app', 'DTSTAMP:' + stamp(now),
      'DTSTART:' + stamp(start), 'DTEND:' + stamp(end), 'SUMMARY:' + summary,
      'LOCATION:' + location, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY',
      'TRIGGER:-PT' + FAVORITE_REMINDER_MINUTES + 'M', 'DESCRIPTION:' + summary + ' · ' + location,
      'END:VALARM', 'END:VEVENT');
    count++;
  }
  const content = count ? ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AgendaFest//Concerts//EN',
    'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR', ''].map(fold).join('\r\n') : '';
  return { content, count, skipped: ids.size };
}

export const leadTimes=[0,5,10,15,30,60] as const;
export function meetingCalendar(edition:FestivalEdition,q:Meeting,lead:number,label:string,now=new Date()){
  const {start,end}=slot(q);
  if(!occupied(q)||!q.id||q.edition!==edition.config.edicionId||!Number.isFinite(end)||
    !(end>start)||!leadTimes.some(value=>value===lead)||start-lead*60000<=+now)return null;
  const title=escapeText(label+' · '+edition.config.visibleName);
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//AgendaFest//Meetups//EN','CALSCALE:GREGORIAN',
    'BEGIN:VEVENT','UID:meet/'+encodeURIComponent(q.id)+'@agendafest.app','DTSTAMP:'+stamp(now),
    'DTSTART:'+stamp(new Date(start)),'DTEND:'+stamp(new Date(end)),'CLASS:PRIVATE',
    'SUMMARY:'+title,'LOCATION:'+escapeText(q.place),
    ...(lead?['BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:-PT'+lead+'M','DESCRIPTION:'+title,'END:VALARM']:[]),
    'END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n');
}
