-- The learner's own choice of model for the 'plan' AI tasks (course plans,
-- homework checks), like ai_light_model for the light tasks. Null = the
-- server's standard; used only while it is on the server's allowed list
-- (secret AI_PLAN_MODELS). profiles keeps its row level security.

alter table public.profiles
  add column ai_plan_model text check (length(ai_plan_model) between 1 and 100);
