-- Why an AI call failed, in a few words, for comparing models: the HTTP code
-- and the service's message, "timeout", "cut off", or the reason the answer
-- failed validation. Null for a call that worked. Never holds request or
-- answer content (CLAUDE.md rule 3: nothing the learner wrote is logged).
-- Written only by the Edge Function (service role); ai_usage keeps its row
-- level security (owner can read).

alter table public.ai_usage
  add column error text check (length(error) <= 500);
