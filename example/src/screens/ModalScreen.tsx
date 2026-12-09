import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { WalkaboutHost, useWalkaboutTarget } from 'react-native-walkabout';
import { Button } from './Button';

/** A native modal renders above the provider, so it hosts the tour itself. */
export function ModalScreen() {
  return (
    <WalkaboutHost>
      <Content />
    </WalkaboutHost>
  );
}

function Content() {
  const navigation = useNavigation();
  const action = useWalkaboutTarget('modal-action');
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>A native modal</Text>
      <Button
        ref={action}
        label="Close"
        testID="close-modal"
        onPress={() => navigation.goBack()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 24, gap: 16 },
  title: { fontSize: 22, fontWeight: '600' },
});
