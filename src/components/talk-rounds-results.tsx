/**
 * Talk Rounds: results at the end (teacher screen and each phone), like the
 * word games' awards. Built on the Core leaderboard.
 */
import { StyleSheet, View } from 'react-native';

import { Leaderboard } from '@/core/live/leaderboard';
import type { LiveParticipant, LiveSession } from '@/core/live/session';
import { ThemedText } from '@/core/ui/themed-text';
import { Spacing } from '@/core/ui/theme';
import { speakingResults } from '@/lib/leaderboards';
import { isTakingTurns } from '@/lib/talk-rounds';

// ===========================================================================
// Settings
// ===========================================================================

/** Phones show the top few, plus the student's own row. */
const PHONE_TOP = 5;

// ===========================================================================

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function TalkRoundsResults({
  session,
  participants,
  myId,
}: {
  session: LiveSession;
  participants: readonly LiveParticipant[];
  /** A student's phone: their own line and row. */
  myId?: string;
}) {
  // Points differ only by follow-up questions, which come with taking turns.
  if (!isTakingTurns(session) || session.roster.length === 0) return null;
  const results = speakingResults(session, participants);
  const most = Math.max(0, ...results.map((r) => r.followUps));
  const winners = results.filter((r) => r.followUps === most);
  const me = myId ? results.find((r) => r.id === myId) : undefined;
  const myPlace = me ? results.filter((r) => r.points > me.points).length + 1 : 0;

  return (
    <View style={styles.wrap}>
      {me ? (
        <ThemedText type="smallBold">
          You asked {plural(me.followUps, 'follow-up question', 'follow-up questions')}: place {myPlace} of{' '}
          {results.length}.
        </ThemedText>
      ) : null}
      <ThemedText type="smallBold">
        {most > 0
          ? `🏅 Most follow-up questions: ${winners.map((w) => w.name).join(', ')} (${most})`
          : '🏅 No follow-up questions were ticked this time.'}
      </ThemedText>
      <Leaderboard
        title="Points"
        highlight={myId}
        limit={myId ? PHONE_TOP : undefined}
        rows={results.map((r) => ({
          key: r.id,
          name: r.name,
          points: r.points,
          // Phones are narrow: the student's own line above says it.
          detail: myId ? undefined : plural(r.followUps, 'follow-up question', 'follow-up questions'),
        }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
});
