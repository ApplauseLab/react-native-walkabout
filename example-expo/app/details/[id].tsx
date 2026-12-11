import { useLocalSearchParams } from 'expo-router';
import { Card } from '../../card';

export default function Details() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Card target="details-card">Details {id}</Card>;
}
