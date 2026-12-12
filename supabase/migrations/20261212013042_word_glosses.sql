-- Translations of the words of a sentence in a lesson, so a learner can tap
-- a word and see what it means there. Written by the Edge Function (task
-- gloss_sentences) the first time a sentence is asked about, then read from
-- here, so a sentence costs one AI call per learner and language.
-- Only the Edge Function writes rows (with the service role, after checking
-- the AI's answer); the learner can read and delete their own.
create table public.sentence_glosses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Language of the translations (the course language).
  lang text not null check (lang in ('en', 'de', 'es', 'ko')),
  -- The Korean sentence, NFC and trimmed.
  sentence text not null check (sentence is nfc normalized and length(sentence) between 1 and 300),
  -- [{"word": "학생이에요", "gloss": "bin Student"}], the sentence's words in order.
  words jsonb not null check (jsonb_typeof(words) = 'array'),
  created_at timestamptz not null default now(),
  unique (user_id, lang, sentence)
);

alter table public.sentence_glosses enable row level security;

create policy "sentence_glosses: owner can read" on public.sentence_glosses
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "sentence_glosses: owner can delete" on public.sentence_glosses
  for delete to authenticated using ((select auth.uid()) = user_id);
