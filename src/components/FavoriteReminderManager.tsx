import { useEffect } from 'react';
import type { FestivalEdition } from '../data/festivalData';
import {
  FAVORITE_REMINDER_MINUTES,
  findDueFavoriteReminders,
  getActStartTime,
} from '../services/favoriteReminders';
import { changed, pushConfigured, pushEnabled, syncPush } from '../services/webPush';
import { platform } from '../services/platform';
import { readScheduledAgenda, subscribeAgenda } from '../services/agendaSelections';
import { validVenueAct } from '../services/agendaReconciliation';
import { storage } from '../services/storage';
import type { Language } from '../utils/translations';

interface FavoriteReminderManagerProps {
  editions: FestivalEdition[];
  language: Language;
}

const getReminderTitle = (band: string, language: Language): string => (
  language === 'en'
    ? `${band} starts in 15 minutes`
    : language === 'fr'
      ? `${band} commence dans 15 minutes`
      : `${band} empieza en 15 minutos`
);

const getNativeNotificationId = (value: string): number => {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0) & 0x7fffffff;
};

// Complete the last OS operation before replacing the schedule on a new render.
let nativeQueue = Promise.resolve();

export const FavoriteReminderManager = ({
  editions,
  language,
}: FavoriteReminderManagerProps) => {
  useEffect(() => {
    let cancelled = false;
    let lastNativeSchedule = '';

    const syncNativeReminders = async () => {
      const enabled = storage.getJson<boolean>('af_favorite_reminders_enabled', false) === true;
      const permission = await platform.checkNotificationPermission();

      if (cancelled) return;
      if (!enabled || permission !== 'granted') {
        if (lastNativeSchedule !== 'disabled') {
          const synced = await platform.syncScheduledNotifications([]);
          if (synced) lastNativeSchedule = 'disabled';
        }
        return;
      }

      const now = new Date();
      const notifications = editions.flatMap((edition) => {
        const editionId = edition.config.edicionId;
        const favorites = new Set(
          readScheduledAgenda(editionId)
        );

        return edition.days.flatMap((day) =>
          day.acts
            .filter((act) => favorites.has(act.id) && validVenueAct(act, day.id, edition))
            .map((act) => {
              const startsAt = getActStartTime(act, edition.config.dayEndHour, edition.config.timezone, day.id);
              const notifyAt = new Date(
                startsAt.getTime() - FAVORITE_REMINDER_MINUTES * 60 * 1000
              );

              return {
                id: getNativeNotificationId(`${editionId}:${act.id}`),
                title: getReminderTitle(act.band, language),
                body: `${act.start} · ${act.stage}`,
                at: notifyAt,
                tag: `agendafest-${editionId}-${act.id}`,
              };
            })
            .filter((notification) => notification.at.getTime() > now.getTime())
        );
      });
      notifications.sort((a,b) => a.at.getTime() - b.at.getTime() || a.id - b.id);
      const scheduleSignature = JSON.stringify(
        notifications.map(({ id, title, body, at }) => [id, title, body, at.toISOString()])
      );

      if (scheduleSignature === lastNativeSchedule || cancelled) return;

      const synced = await platform.syncScheduledNotifications(notifications);
      if (synced) lastNativeSchedule = scheduleSignature;
    };

    const checkWebReminders = async () => {
      if (pushConfigured) {
        if (pushEnabled()) await syncPush(editions,language);
        return;
      }
      if (
        storage.getJson<boolean>('af_favorite_reminders_enabled', false) !== true
        || await platform.checkNotificationPermission() !== 'granted'
      ) {
        return;
      }

      for (const edition of editions) {
        if (cancelled) return;

        const editionId = edition.config.edicionId;
        const favorites = new Set(
          readScheduledAgenda(editionId)
        );
        if (favorites.size === 0) continue;

        const sentKey = `af_${editionId}_reminders_sent`;
        const sentIds = new Set(storage.getJson<string[]>(sentKey, []));
        const scheduled = edition.days.flatMap(day => day.acts.filter(act => favorites.has(act.id) && validVenueAct(act, day.id, edition)).map(act => ({ act, day: day.id })));
        const starts = new Map(scheduled.map(({ act, day }) => [act.id, getActStartTime(act, edition.config.dayEndHour, edition.config.timezone, day)]));
        const favoriteActs = scheduled.map(({ act }) => act);
        const signature = (id: string) => id + '|' + starts.get(id)?.getTime();
        const alreadySent = new Set(favoriteActs.filter(act => sentIds.has(act.id) || sentIds.has(signature(act.id))).map(act => act.id));
        const dueReminders = findDueFavoriteReminders(
          favoriteActs,
          (act) => starts.get(act.id) ?? new Date(NaN),
          new Date(),
          alreadySent,
          FAVORITE_REMINDER_MINUTES,
        );

        for (const { act } of dueReminders) {
          if (cancelled) return;

          const shown = await platform.showNotification(
            getReminderTitle(act.band, language),
            {
              body: `${act.start} · ${act.stage}`,
              icon: './icon.svg',
              badge: './favicon.png',
              tag: `agendafest-${editionId}-${act.id}`,
              silent: false,
            }
          );

          if (shown) {
            sentIds.add(signature(act.id));
            storage.setJson(sentKey, [...sentIds]);
          }
        }
      }
    };

    const checkReminders = platform.isNativeApp()
      ? () => {
        nativeQueue = nativeQueue.catch(() => {}).then(() => cancelled ? undefined : syncNativeReminders());
        return nativeQueue;
      }
      : checkWebReminders;

    let busy = false;
    let pending = false;
    const check = async () => {
      if (busy) { pending = true; return; }
      busy = true;
      try { await checkReminders(); } catch { /* Retry on the next change or interval. */ }
      finally { busy = false; if (pending && !cancelled) { pending = false; void check(); } }
    };
    const refresh = () => { void check(); };
    const resume = () => { if (!document.hidden) refresh(); };
    const unsubscribe = subscribeAgenda(refresh);
    window.addEventListener(changed, refresh);
    window.addEventListener('af:reminder-preference', refresh);
    document.addEventListener('visibilitychange', resume);
    void check();
    const timer = window.setInterval(check, 30_000);

    return () => {
      cancelled = true;
      unsubscribe();
      window.removeEventListener(changed, refresh);
      window.removeEventListener('af:reminder-preference', refresh);
      document.removeEventListener('visibilitychange', resume);
      window.clearInterval(timer);
    };
  }, [editions, language]);

  return null;
};
