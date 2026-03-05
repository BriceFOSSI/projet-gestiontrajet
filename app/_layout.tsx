import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, Text, ActivityIndicator } from 'react-native';
import AuthProvider from './context/AuthContext';
import { useAuth } from './context/AuthContext';

// Composant séparé pour éviter les hooks avant le Provider
function AppContent() {
  const { user, isLoading } = useAuth();
  
  console.log('🔍 AppContent - User:', user?.email, 'Loading:', isLoading);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f5f5f5' }}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={{ marginTop: 10 }}>Chargement...</Text>
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {!user ? (
        // Routes publiques
        <>
          <Stack.Screen name="index" options={{ title: 'Accueil' }} />
          <Stack.Screen name="login" options={{ title: 'Connexion' }} />
          <Stack.Screen name="register" options={{ title: 'Inscription' }} />
        </>
      ) : (
        // Routes protégées
        <>
          <Stack.Screen name="(drawer)" />
          <Stack.Screen 
            name="trip-details/[id]" 
            options={{ 
              presentation: 'modal',
              title: 'Détails du trajet'
            }} 
          />
        </>
      )}
    </Stack>
  );
}

export default function RootLayout() {
  console.log('🚀 RootLayout monté');
  
  return (
    <AuthProvider>
      <AppContent />
      <StatusBar style="auto" />
    </AuthProvider>
  );
}