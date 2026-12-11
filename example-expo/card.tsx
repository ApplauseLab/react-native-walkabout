import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShowOffTarget } from '@applauselab/show-off';

export function Card({
  target,
  children,
}: {
  target: string;
  children: ReactNode;
}) {
  const ref = useShowOffTarget(target);
  return (
    <View ref={ref} style={styles.card}>
      <Text>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    margin: 20,
    padding: 24,
    borderRadius: 12,
  },
});
