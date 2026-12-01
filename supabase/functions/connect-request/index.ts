// connect-request: a signed-in tourist asks to join a teacher-supervised group session (PRD R-16, R-17).
// Logic and contract: ../_shared/connect.ts. Owner steps: docs/supabase-setup.md.
import { z } from 'npm:zod@3.23.8';
import { connectRequest } from '../_shared/connect.ts';

const deps = { url: Deno.env.get('SUPABASE_URL') || '', key: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '', fetch, z,
  pilotOpen: false }; // The 1:1 pilot uses the database switch and connect_write.
Deno.serve(req => connectRequest(req, deps));
