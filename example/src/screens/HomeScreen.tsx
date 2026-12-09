import { useContext } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useWalkabout, useWalkaboutTarget } from 'react-native-walkabout';
import type { RootStack } from '../App';
import { Button } from './Button';
import { Sheet, SheetContext } from './Sheet';

export function HomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStack>>();
  const walkabout = useWalkabout();
  const sheet = useContext(SheetContext);
  const create = useWalkaboutTarget('create');
  const details = useWalkaboutTarget('open-details');

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Home</Text>
      <Button
        label="Start tour"
        testID="start-tour"
        onPress={() => walkabout.start('welcome')}
      />
      <Button
        ref={details}
        label="Open details"
        testID="open-details"
        onPress={() => navigation.navigate('Details')}
      />
      <Button
        label="Open sheet"
        testID="open-sheet"
        onPress={() => sheet?.current?.present()}
      />
      <Button
        label="Open modal"
        testID="open-modal"
        onPress={() => navigation.navigate('Modal')}
      />
      <Pressable
        ref={create}
        style={styles.fab}
        accessibilityLabel="Create"
        onPress={() => {}}
      >
        <Text style={styles.plus}>+</Text>
      </Pressable>
      <Sheet />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 24, gap: 16 },
  title: { fontSize: 28, fontWeight: '700' },
  fab: {
    position: 'absolute',
    right: 24,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plus: { color: '#FFFFFF', fontSize: 28, lineHeight: 30 },
});
