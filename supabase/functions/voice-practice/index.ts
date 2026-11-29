import { z } from 'npm:zod@3.23.8';
import { voicePractice, voiceSchemas } from '../_shared/voice-practice.ts';

const schemas = voiceSchemas(z);

Deno.serve(req => voicePractice(req, {
  url: Deno.env.get('SUPABASE_URL') || '',
  key: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '',
  env: {
    GROQ_API_KEY: Deno.env.get('GROQ_API_KEY'),
    CLOUDFLARE_ACCOUNT_ID: Deno.env.get('CLOUDFLARE_ACCOUNT_ID'),
    CLOUDFLARE_AI_TOKEN: Deno.env.get('CLOUDFLARE_AI_TOKEN'),
  },
  parse(value) {
    const parsed = schemas.request.safeParse(value);
    return parsed.success ? parsed.data : null;
  },
  parseFeedback(value) {
    const parsed = schemas.feedback.safeParse(value);
    return parsed.success ? parsed.data : null;
  },
  fetch,
}));
