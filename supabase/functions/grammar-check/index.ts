// grammar-check: authenticated, age-gated LanguageTool check of typed text under a daily quota (PRD §8.4 / §9).
import { grammarCheck } from '../_shared/grammar-check.ts';

Deno.serve(req => grammarCheck(req, {
  url: Deno.env.get('SUPABASE_URL') || '',
  key: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '',
  fetch,
}));
