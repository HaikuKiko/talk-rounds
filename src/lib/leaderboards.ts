/**
 * Points for the class leaderboards, from word games and speaking (saved here
 * when a game for a class ends). The Leaderboards page adds them up per student.
 */
import { useEffect, useRef } from 'react';

import { sessionClassId } from '@/core/classes/classes';
import { saveScores, SCORE_DAYS, type SavedScore, type ScoreRow } from '@/core/live/scores';
import type { LiveParticipant, LiveSession } from '@/core/live/session';
import { requireSupabase } from '@/core/app/supabase';
import { isPretendName } from '@/lib/pretend-students';
import { gameResults } from '@/lib/word-game-results';
import type { WordGameKind } from '@/lib/word-game';
import type { SessionEvent } from '@/core/live/events';

// ===========================================================================
// Settings (chosen so one activity of each kind is worth roughly the same)
// ===========================================================================

/** Word games: each word-game point is worth this many leaderboard points. */
export const WORD_GAME_POINT_SCALE = 50;
/** Speaking: points for each round a student took part in. */
export const SPEAKING_ROUND_POINTS = 500;
/** Speaking (take turns): points for each follow-up question a student asked. */
export const FOLLOW_UP_POINTS = 200;

// ===========================================================================

export const ACTIVITIES = {
  'word-game': { name: 'Word games', emoji: '🔥', unit: ['game', 'games'] },
  speaking: { name: 'Speaking', emoji: '🗣️', unit: ['session', 'sessions'] },
} as const;
export type Activity = keyof typeof ACTIVITIES;

/** Speaking: one student's result (rounds taken part in, follow-up questions asked). */
export type SpeakingResult = { id: string; name: string; rounds: number; followUps: number; points: number };

/** Speaking results for everyone in the session (pretend students too), best first. */
export function speakingResults(session: LiveSession, participants: readonly LiveParticipant[]): SpeakingResult[] {
  const rounds = session.roster.length > 0 ? session.round + 1 : 0;
  return session.roster
    .map((p) => {
      const followUps = participants.find((q) => q.id === p.id)?.asked_follow_ups?.length ?? 0;
      return { id: p.id, name: p.name, rounds, followUps, points: rounds * SPEAKING_ROUND_POINTS + followUps * FOLLOW_UP_POINTS };
    })
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
}

/** Speaking points for the class leaderboard (real students only). */
export function speakingScores(session: LiveSession, participants: readonly LiveParticipant[]): ScoreRow[] {
  return speakingResults(session, participants)
    .filter((p) => !isPretendName(p.name))
    .map((p) => ({ name: p.name, points: p.points, details: { rounds: p.rounds, follow_ups: p.followUps } }));
}

/** Word game points (the game's own points, scaled). */
export function wordGameScores(kind: WordGameKind, session: LiveSession, events: readonly SessionEvent[]): ScoreRow[] {
  return gameResults(kind, session, events)
    .players.filter((p) => !isPretendName(p.name))
    .map((p) => ({
      name: p.name,
      points: p.points * WORD_GAME_POINT_SCALE,
      details: { game_points: p.points, guessed: p.guessed, explained: p.explained },
    }));
}

/**
 * Saves a finished game's points once, only when it was for a class (games
 * without a class, demos and public sessions are not saved).
 */
export function useSaveClassScores(
  activity: Activity,
  session: LiveSession,
  demo: boolean,
  rows: () => Promise<ScoreRow[]>,
  onError: (message: string) => void,
) {
  const saved = useRef(false);
  const classId = sessionClassId(session);
  const finished = session.status === 'finished';
  const rowsNow = useRef(rows);
  rowsNow.current = rows;
  const onErrorNow = useRef(onError);
  onErrorNow.current = onError;

  useEffect(() => {
    if (!finished || !classId || demo || saved.current) return;
    saved.current = true;
    rowsNow
      .current()
      .then((list) => saveScores(activity, session.id, session.id, list, classId))
      .catch((e) => onErrorNow.current(`The points could not be saved: ${e instanceof Error ? e.message : e}`));
  }, [finished, classId, demo, activity, session.id]);
}
