import { useContext, useState } from 'react';
import { Button, Text, View } from 'react-native';
import { BottomSheetModal, BottomSheetView } from '@gorhom/bottom-sheet';
import { useShowOff } from '@applauselab/show-off';
import { Card } from '../../card';
import { SheetContext } from '../../tour';

export default function Home() {
  const sheet = useContext(SheetContext);
  const { start } = useShowOff();
  const [alreadyFinished, setAlreadyFinished] = useState(false);

  return (
    <View>
      <Card target="home-card">Home card</Card>
      <Button
        title="Start tour once"
        onPress={async () => {
          setAlreadyFinished(!(await start('welcome', { once: true })));
        }}
      />
      <Button
        title="Replay tour"
        onPress={() => {
          setAlreadyFinished(false);
          start('welcome', { restart: true });
        }}
      />
      {alreadyFinished ? <Text>Tour already completed</Text> : null}
      <BottomSheetModal ref={sheet} snapPoints={['40%']}>
        <BottomSheetView>
          <Card target="sheet-card">Sheet card</Card>
        </BottomSheetView>
      </BottomSheetModal>
    </View>
  );
}
