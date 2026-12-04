import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  AGENT_FILMS,
  AGENT_FILM_ASPECT,
  MCP_ACCESS_MESSAGE,
  MCP_URL,
  agentFilmUrl,
  type AgentFilm,
} from '@sabeel/shared';
import { useNav } from '../nav';
import { ADDRESS_ACTION, giveAddress } from '../share';
import { space, type, useTheme } from '../theme';
import { HelpFilm } from '../components/HelpFilm';
import { Body, Card, Heading, Hint, IconAction, Row, Screen, Title } from '../components/ui';

function agentFilm(id: string): AgentFilm {
  const film = AGENT_FILMS.find((f) => f.id === id);
  if (!film) throw new Error(`no AI-assistant film ${id}`);
  return film;
}

/** What each assistant asks for, in the order it asks, as the films show it. */
const STEPS: { film: AgentFilm; name: string; steps: string[] }[] = [
  {
    film: agentFilm('connect-claude'),
    name: 'Claude',
    steps: [
      'At claude.ai, open Plugins in the side panel.',
      'Click Add, then Add custom connector.',
      'Paste the address as the Server URL, and click Continue.',
      'Check the name, then click Add.',
      'Click Sign in with Google, and sign in with your oursabeel.com account.',
      'The first time Claude uses Sabeel Kanban, choose Always allow.',
    ],
  },
  {
    film: agentFilm('connect-chatgpt'),
    name: 'ChatGPT',
    steps: [
      'At chatgpt.com, open Plugins in the side panel.',
      'Click Add, then Add custom MCP server.',
      'Name it Sabeel Kanban, and paste the address under Connection.',
      'Tick I understand and want to continue, then click Create as a plugin.',
      'Click Continue to Sabeel Kanban, then Sign in with Google, with your oursabeel.com account.',
      'To use it, find Sabeel Kanban in Plugins and choose Try now.',
    ],
  },
];

/**
 * One assistant's recording, the column's width and its own shape, IN the
 * page: the steps are read under it while it plays (Faisal, 2026-12-04), and
 * full screen is the player's own control.
 */
function AgentRecording({ film }: { film: AgentFilm }) {
  const [width, setWidth] = useState<number | null>(null);
  const [unplayable, setUnplayable] = useState(false);
  return (
    <View style={styles.recording} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {unplayable ? (
        <Card>
          <Body>This recording could not be played. Check your connection and try again.</Body>
        </Card>
      ) : width ? (
        <HelpFilm
          video={agentFilmUrl(film.id)}
          size={{ width, height: width / AGENT_FILM_ASPECT }}
          onError={() => setUnplayable(true)}
        />
      ) : null}
    </View>
  );
}

/**
 * More → Help → Connecting an AI assistant: how to connect Claude or ChatGPT
 * to Kanban through the MCP server — its address, to copy (to share, on a
 * phone), and for each assistant a recording of it being done with the steps
 * under it.
 */
export function HelpAgentScreen() {
  const nav = useNav();
  const t = useTheme();
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), 2200);
    return () => clearTimeout(timer);
  }, [note]);
  const give = async () => {
    const result = await giveAddress(MCP_URL);
    if (result === 'copied') setNote('Address copied');
    else if (result === 'unavailable') setNote('Copying is not allowed here. Select the address instead.');
  };
  return (
    <Screen width="read">
      <Row style={styles.between}>
        <Title>Connecting an AI assistant</Title>
        <IconAction icon="arrow-back" label="Back" onPress={nav.pop} />
      </Row>
      <Body>
        Claude, ChatGPT and other AI assistants can work in Kanban for you: find cards,
        add and change them, and comment. An assistant acts as you and can do only what
        you can. A robot beside your name marks each change it makes.
      </Body>
      <Hint>{MCP_ACCESS_MESSAGE}</Hint>

      <Heading action={<IconAction icon={ADDRESS_ACTION.icon} label={ADDRESS_ACTION.label} onPress={give} />}>
        The address
      </Heading>
      <Card>
        <Text testID="mcp-url" selectable style={[type.body, { color: t.text.primary }]}>
          {MCP_URL}
        </Text>
      </Card>
      {note ? <Hint>{note}</Hint> : null}
      <Hint>
        Set it up on a computer, at claude.ai or chatgpt.com. Any other assistant that
        can add an MCP server connects to the same address.
      </Hint>

      {STEPS.map(({ film, name, steps }) => (
        <View key={film.id} testID={`agent-${film.id}`}>
          <Heading>{name}</Heading>
          <AgentRecording film={film} />
          {steps.map((step, i) => (
            <View key={step} testID="agent-step" style={styles.step}>
              <Text style={[type.body, styles.number, { color: t.text.secondary }]}>{i + 1}.</Text>
              <View style={styles.stepText}>
                <Body>{step}</Body>
              </View>
            </View>
          ))}
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  between: { justifyContent: 'space-between' },
  step: { flexDirection: 'row', gap: space.sm, marginBottom: space.xs },
  number: { minWidth: 20 },
  recording: { marginBottom: space.md },
  stepText: { flex: 1, flexShrink: 1 },
});
