import { StyleSheet, Text, View } from 'react-native';
import { useWalkaboutTarget } from 'react-native-walkabout';

export function DetailsScreen() {
  const card = useWalkaboutTarget('details-card');
  return (
    <View style={styles.screen}>
      <View ref={card} style={styles.card}>
        <Text style={styles.title}>Details</Text>
        <Text>A screen pushed on the root stack.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 24 },
  card: { padding: 20, borderRadius: 16, backgroundColor: '#E5E7EB', gap: 8 },
  title: { fontSize: 20, fontWeight: '600' },
});
