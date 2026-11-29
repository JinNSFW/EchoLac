import webpush from 'npm:web-push@3.6.7';
import { reminders } from '../_shared/reminders.ts';

let vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY') || '';
try {
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') || '',
    vapidPublic, Deno.env.get('VAPID_PRIVATE_KEY') || '');
} catch { vapidPublic = ''; }

Deno.serve(req => reminders(req, {
  url: Deno.env.get('SUPABASE_URL') || '',
  serviceKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '',
  vapidPublic,
  fetch,
  async send(subscription, locale) {
    await webpush.sendNotification(subscription, JSON.stringify({ kind: 'practice-reminder', locale }), {
      TTL: 300, urgency: 'low', timeout: 8000,
    });
  },
}));
