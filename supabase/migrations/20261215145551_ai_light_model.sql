-- The learner's own choice of model for the 'light' AI tasks (lessons,
-- practice, chat, suggestions, answer checks, word translations); see
-- "AI connections" in SPEC.md. Null = the server's standard. The Edge
-- Function uses it only while it is on the server's list of allowed models
-- (secret AI_LIGHT_MODELS), so the column cannot unlock other models.
-- profiles keeps its row level security (owner only).

alter table public.profiles
  add column ai_light_model text check (length(ai_light_model) between 1 and 100);
