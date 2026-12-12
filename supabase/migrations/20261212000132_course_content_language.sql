-- The language a course's texts are written in (explanations, meanings,
-- practice, tutor replies), apart from the language being learned.
-- Before this, every AI call used the app language of that moment, so a
-- course got mixed languages when the learner switched the app language.
-- Set by the first plan (from the app language at that moment) and kept;
-- existing courses take it from their latest lesson, and the rest get it
-- from the next AI request.
alter table public.courses
  add column content_lang text check (content_lang in ('en', 'de', 'es', 'ko'));

comment on column public.courses.content_lang is
  'Language of the course texts (app language code); fixed once the course is planned.';

-- Existing courses: the language of the most recently prepared lesson.
update public.courses c
set content_lang = (
  select l.explanation ->> 'lang'
  from public.lessons l
  where l.course_id = c.id
    and l.explanation ->> 'lang' in ('en', 'de', 'es', 'ko')
  order by l.prepared_at desc nulls last
  limit 1
)
where c.content_lang is null;
