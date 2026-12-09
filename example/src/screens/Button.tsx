import type { Ref } from 'react';
import { Pressable, StyleSheet, Text, type HostInstance } from 'react-native';

export function Button({
  label,
  onPress,
  ref,
  testID,
}: {
  label: string;
  onPress: () => void;
  ref?: Ref<HostInstance> | undefined;
  testID: string;
}) {
  return (
    <Pressable
      ref={ref ?? null}
      onPress={onPress}
      testID={testID}
      style={styles.button}
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'flex-start',
    backgroundColor: '#2563EB',
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  label: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});
