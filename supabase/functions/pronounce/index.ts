// pronounce: authenticated pronunciation assessment via Groq Whisper (word level) under a daily quota (PRD §8.4 / §9).
import { z } from 'npm:zod@3.23.8';
import { pronounce, requestSchema } from '../_shared/pronounce.ts';

const request = requestSchema(z);

Deno.serve(req => pronounce(req, {
  url: Deno.env.get('SUPABASE_URL') || '',
  key: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '',
  parse(data) {
    const result = request.safeParse(data);
    return result.success ? result.data : null;
  },
  groqKey: Deno.env.get('GROQ_API_KEY'),
  fetch,
}));
