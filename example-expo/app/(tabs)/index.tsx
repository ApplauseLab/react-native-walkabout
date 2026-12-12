import { useContext, useState } from 'react';
import { useRouter } from 'expo-router';
import { Button, Text, View } from 'react-native';
import { BottomSheetModal, BottomSheetView } from '@gorhom/bottom-sheet';
import { useShowOff } from '@applauselab/show-off';
import { Card } from '../../card';
import { RoleContext, SheetContext, type DemoRole } from '../../tour';

export default function Home() {
  const sheet = useContext(SheetContext);
  const role = useContext(RoleContext);
  const { start } = useShowOff();
  const router = useRouter();
  const [alreadyFinished, setAlreadyFinished] = useState(false);
  const startAs = (value: DemoRole) => {
    if (!role) return;
    role.current = value;
    start('roles', { restart: true });
  };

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
      <Button
        title="Run diagnostics demo"
        onPress={() => start('diagnostic-demo')}
      />
      <Button title="Tour events" onPress={() => router.push('/events')} />
      <Button title="Tour as a member" onPress={() => startAs('member')} />
      <Button title="Tour as an admin" onPress={() => startAs('admin')} />
      <BottomSheetModal ref={sheet} snapPoints={['40%']}>
        <BottomSheetView>
          <Card target="sheet-card">Sheet card</Card>
        </BottomSheetView>
      </BottomSheetModal>
    </View>
  );
}
