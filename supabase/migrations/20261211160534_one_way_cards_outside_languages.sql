-------------------------------------------------------------------------------
-- One-way flashcards outside language decks.
--
-- A word of a language is learned both ways (recognition: word → meaning;
-- production: meaning → type the word). For other subjects (science,
-- general) the second direction makes little sense: typing "Newton's second
-- law" from its statement is not what the learner needs. Their items get one
-- card: the question (term) on the front, the answer (meaning) on the back,
-- self-graded (card_type 'recognition').
--
-- Production cards that non-language items already have are suspended, not
-- deleted: deleting a card would delete its rows in review_events.
-------------------------------------------------------------------------------
create or replace function public.create_cards_for_new_item()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_subject text;
begin
  select subject into v_subject from public.decks where id = new.deck_id;
  insert into public.cards (user_id, item_id, card_type)
  values (new.user_id, new.id, 'recognition');
  if v_subject = 'language' then
    insert into public.cards (user_id, item_id, card_type)
    values (new.user_id, new.id, 'production');
    if new.kind = 'vocab' then
      insert into public.cards (user_id, item_id, card_type)
      values (new.user_id, new.id, 'listening');
    end if;
  end if;
  return new;
end;
$$;

update public.cards c
   set suspended = true
  from public.items i
  join public.decks d on d.id = i.deck_id
 where c.item_id = i.id
   and c.card_type = 'production'
   and d.subject <> 'language'
   and not c.suspended;
