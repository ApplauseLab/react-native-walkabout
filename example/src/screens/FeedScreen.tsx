import { useRef } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useWalkaboutTarget } from 'react-native-walkabout';

const rows = Array.from({ length: 30 }, (_, index) => index);

function Row({
  index,
  list,
}: {
  index: number;
  list: React.RefObject<FlatList<number> | null>;
}) {
  const ref = useWalkaboutTarget(`row-${index}`, { scroll: list });
  return (
    <View ref={ref} style={styles.row}>
      <Text style={styles.text}>{`Row ${index + 1}`}</Text>
    </View>
  );
}

export function FeedScreen() {
  const list = useRef<FlatList<number>>(null);
  return (
    <FlatList
      ref={list}
      data={rows}
      keyExtractor={(item) => String(item)}
      renderItem={({ item }) => <Row index={item} list={list} />}
    />
  );
}

const styles = StyleSheet.create({
  row: {
    padding: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#D1D5DB',
  },
  text: { fontSize: 16 },
});
