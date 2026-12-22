-- D138. La clé publique ne fait plus que lire. Joueurs, réponses, points et parties solo passent
-- par le serveur. À jouer APRÈS le déploiement des routes `/api/player`, `/api/answer` et `/api/solo` :
-- l'ancienne version du site écrit encore avec cette clé. Aucune table hors `quiz_` n'est touchée.
begin;
set local lock_timeout = '5s';

-- Départ de la manche en cours, à l'heure de la base : sert à refuser un temps de réponse impossible
alter table public.quiz_games add column if not exists round_started_at timestamptz;

create or replace function public.quiz_mark_round_start() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.phase = 'quiz' then new.round_started_at := now(); end if;
  elsif new.phase = 'quiz' and (old.phase <> 'quiz'
      or old.current_question_sequence <> new.current_question_sequence) then
    new.round_started_at := now();
  end if;
  return new;
end $$;
revoke all on function public.quiz_mark_round_start() from public, anon, authenticated;

drop trigger if exists quiz_games_round_start on public.quiz_games;
create trigger quiz_games_round_start before insert or update on public.quiz_games
  for each row execute function public.quiz_mark_round_start();

drop policy if exists "Creation solo quiz_games" on public.quiz_games;
drop policy if exists "Fin solo quiz_games" on public.quiz_games;
drop policy if exists "Suppression solo training quiz_games" on public.quiz_games;
drop policy if exists "Insertion quiz_participants" on public.quiz_participants;
drop policy if exists "Mise a jour quiz_participants" on public.quiz_participants;
drop policy if exists "Insertion quiz_answers" on public.quiz_answers;

revoke all on public.quiz_games, public.quiz_participants, public.quiz_answers from anon, authenticated;
grant select on public.quiz_games, public.quiz_participants, public.quiz_answers to anon, authenticated;

commit;
