import { createContext, useContext, type RefObject } from 'react';
import { StyleSheet, Text } from 'react-native';
import { BottomSheetModal, BottomSheetView } from '@gorhom/bottom-sheet';
import { useWalkaboutTarget } from 'react-native-walkabout';
import { Button } from './Button';

export const SheetContext =
  createContext<RefObject<BottomSheetModal | null> | null>(null);

export function Sheet() {
  const sheet = useContext(SheetContext);
  const action = useWalkaboutTarget('sheet-action');
  return (
    <BottomSheetModal ref={sheet} snapPoints={['40%']}>
      <BottomSheetView style={styles.content}>
        <Text style={styles.title}>A bottom sheet</Text>
        <Button
          ref={action}
          label="Sheet action"
          testID="sheet-action"
          onPress={() => sheet?.current?.dismiss()}
        />
      </BottomSheetView>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  content: { padding: 24, gap: 16 },
  title: { fontSize: 18, fontWeight: '600' },
});
