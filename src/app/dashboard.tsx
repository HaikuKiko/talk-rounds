import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/core/ui/button';
import { PRODUCT_NAME } from '@/constants/product';
import { Screen } from '@/core/ui/screen';
import { TeacherOnly, useTeacher } from '@/core/app/teacher-only';
import { ThemedText } from '@/core/ui/themed-text';
import { ThemedView } from '@/core/ui/themed-view';
import { Spacing } from '@/core/ui/theme';
import { useTheme } from '@/core/ui/use-theme';
import { loadContactMessages, type ContactMessage } from '@/core/app/contact';
import { findMyOpenSession } from '@/core/live/session';
import { WORD_GAMES, fetchMyPastGames, type PastGame } from '@/lib/word-game';
import { NOT_CONFIGURED_MESSAGE, supabase } from '@/core/app/supabase';

/** The teacher dashboard, for signed-in teachers only (visitors start at the landing page). */
export default function DashboardRoute() {
  return (
    <TeacherOnly>
      <Dashboard />
    </TeacherOnly>
  );
}

/**
 * The teacher dashboard: speaking sessions, word games and leaderboards.
 * Nothing public links here: visitors see the landing page (/),
 * and students join sessions from the QR code's own page (/join/…).
 */
function Dashboard() {
  const theme = useTheme();
  const [hosting, setHosting] = useState<string | null>(null);
  const configured = supabase !== null;

  // A session this device is running (after a reload or the back button).
  useEffect(() => {
    if (!configured) return;
    findMyOpenSession()
      .then((open) => setHosting(open?.asHost ? open.code : null))
      .catch(() => setHosting(null));
  }, [configured]);

  return (
    <Screen>
      <View style={styles.header}>
        <ThemedText type="smallBold" style={{ color: theme.accent }}>
          TEACHERS
        </ThemedText>
        <ThemedText type="subtitle">{PRODUCT_NAME}</ThemedText>
        <ThemedText themeColor="textSecondary">For teachers: run speaking sessions and word games.</ThemedText>
      </View>

      {hosting && (
        <View style={[styles.card, { backgroundColor: theme.accentSoft }]}>
          <ThemedText type="smallBold">Your session is still running</ThemedText>
          <Button
            label="Back to my session"
            onPress={() => router.push({ pathname: '/session/[code]', params: { code: hosting } })}
          />
          <ThemedText type="small" themeColor="textSecondary">
            Code {hosting}
          </ThemedText>
        </View>
      )}

      <View style={styles.section}>
        <ThemedText type="smallBold">Speaking</ThemedText>
        <Button
          label="🎉 Speed friending"
          disabled={!configured}
          onPress={() => router.push({ pathname: '/host', params: { mode: 'friending' } })}
        />
        <Button
          label="🔥 Word games (Hot Seat, Explain It)"
          disabled={!configured}
          onPress={() => router.push('/word-game')}
        />
        <Button label="🏆 Leaderboards" disabled={!configured} onPress={() => router.push('/leaderboards')} />
        <Button label="General English Rounds" variant="secondary" disabled={!configured} onPress={() => router.push('/host')} />
        <Button label="Use one shared screen instead" variant="secondary" onPress={() => router.push('/single')} />
      </View>

      <View style={styles.section}>
        <ThemedText type="smallBold">Account</ThemedText>
        <Button label="Teacher account" variant="secondary" disabled={!configured} onPress={() => router.push('/teacher')} />
        {!configured && (
          <ThemedText type="small" themeColor="warning">
            {NOT_CONFIGURED_MESSAGE}
          </ThemedText>
        )}
      </View>

      <PastWordGames />
      <Messages />
    </Screen>
  );
}

/** Word games played in the last 30 days: tap one to see its awards again. */
function PastWordGames() {
  const [games, setGames] = useState<PastGame[] | null>(null);
  useEffect(() => {
    fetchMyPastGames()
      .then(setGames)
      .catch(() => setGames([]));
  }, []);
  if (!games || games.length === 0) return null;
  return (
    <View style={styles.section}>
      <ThemedText type="smallBold">Word game results</ThemedText>
      {games.map((g) => (
        <Button
          key={g.code}
          variant="secondary"
          label={`${WORD_GAMES[g.kind].emoji} ${WORD_GAMES[g.kind].name} · ${g.level} · ${new Date(g.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} · ${g.students} students`}
          onPress={() => router.push({ pathname: '/session/[code]', params: { code: g.code } })}
        />
      ))}
    </View>
  );
}

/** Messages left on the contact page ("Keep me posted"), newest first (the owner only). */
function Messages() {
  const { teacher } = useTeacher();
  const isOwner = teacher?.isAdmin === true;
  const [messages, setMessages] = useState<ContactMessage[] | null>(null);
  useEffect(() => {
    if (!isOwner) return;
    loadContactMessages()
      .then(setMessages)
      .catch(() => setMessages([]));
  }, [isOwner]);
  if (!isOwner || !messages) return null;
  return (
    <View style={styles.section}>
      <ThemedText type="smallBold">Messages from the contact page</ThemedText>
      {messages.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          No messages yet.
        </ThemedText>
      ) : (
        messages.map((m) => (
          <ThemedView key={m.id} type="backgroundElement" style={styles.link}>
            <ThemedText type="smallBold" selectable>
              {m.email}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {new Date(m.created_at).toLocaleString()}
            </ThemedText>
            {m.message ? <ThemedText selectable>{m.message}</ThemedText> : null}
          </ThemedView>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: Spacing.one,
  },
  section: {
    gap: Spacing.two,
  },
  card: {
    padding: Spacing.four,
    borderRadius: Spacing.four,
    gap: Spacing.three,
  },
  link: {
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.one,
  },
});
