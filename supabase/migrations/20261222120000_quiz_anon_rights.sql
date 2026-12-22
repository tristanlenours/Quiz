-- D137. La clé publique ne modifie plus ni les packs ni les parties live.
-- À jouer APRÈS le déploiement du relais `/api/studio/rest/v1` : l'ancienne version du site
-- écrit encore avec cette clé. Aucune table hors `quiz_` n'est touchée.
begin;
set local lock_timeout = '5s';

-- Contenu des packs : lecture seule
drop policy if exists "Ecriture quiz_sets" on public.quiz_sets;
drop policy if exists "Ecriture quiz_questions" on public.quiz_questions;
drop policy if exists "Ecriture quiz_choices" on public.quiz_choices;
revoke all on public.quiz_sets, public.quiz_questions, public.quiz_choices, public.quiz_game_results
  from anon, authenticated;
grant select on public.quiz_sets, public.quiz_questions, public.quiz_choices, public.quiz_game_results
  to anon, authenticated;

-- Parties : le navigateur ne crée, ne termine et ne supprime (training) que du solo
drop policy if exists "Ecriture quiz_games" on public.quiz_games;
drop policy if exists "Creation solo quiz_games" on public.quiz_games;
create policy "Creation solo quiz_games" on public.quiz_games for insert
  with check (play_mode = 'solo' and current_question_sequence = 0);
drop policy if exists "Fin solo quiz_games" on public.quiz_games;
create policy "Fin solo quiz_games" on public.quiz_games for update
  using (play_mode = 'solo') with check (play_mode = 'solo');
drop policy if exists "Suppression solo training quiz_games" on public.quiz_games;
create policy "Suppression solo training quiz_games" on public.quiz_games for delete
  using (play_mode = 'solo' and is_training);
revoke all on public.quiz_games from anon, authenticated;
grant select, insert, delete on public.quiz_games to anon, authenticated;
grant update (phase, is_answer_revealed) on public.quiz_games to anon, authenticated;

-- Joueurs et réponses : mêmes gestes qu'avant (les upsert exigent UPDATE), sans le reste
revoke all on public.quiz_participants, public.quiz_answers from anon, authenticated;
grant select, insert, update on public.quiz_participants, public.quiz_answers to anon, authenticated;

commit;
