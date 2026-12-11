import { useRouter } from 'expo-router';
import { Button } from 'react-native';
import { ShowOffHost } from '@applauselab/show-off';
import { Card } from '../card';

export default function Modal() {
  const router = useRouter();

  return (
    <ShowOffHost>
      <Card target="modal-card">Modal card</Card>
      <Button title="Close modal" onPress={() => router.back()} />
    </ShowOffHost>
  );
}
