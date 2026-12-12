import { useContext } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { TelemetryContext } from '../tour';

export default function Events() {
  const events = useContext(TelemetryContext);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text accessibilityRole="header">Tour events</Text>
      {events.length === 0 ? <Text>Run a tour to see its events.</Text> : null}
      {events.map(({ id, event }) => (
        <Text key={id} selectable>
          {JSON.stringify(event, null, 2)}
        </Text>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({ content: { padding: 20, gap: 16 } });
