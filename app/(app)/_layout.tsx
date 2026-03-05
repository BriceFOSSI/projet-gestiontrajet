// app/(app)/_layout.tsx
import { Stack } from 'expo-router';

export default function AppLayout() {
  return (
    <Stack>
      <Stack.Screen 
        name="trip-details/[id]" 
        options={{ 
          headerShown: true,
          title: 'Détails du trajet',
          headerStyle: { backgroundColor: '#6366F1' },
          headerTintColor: '#FFFFFF',
        }} 
      />
    </Stack>
  );
}