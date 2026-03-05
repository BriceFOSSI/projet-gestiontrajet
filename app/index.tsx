import { Redirect } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';
import { useEffect, useState } from 'react';
import { initDatabase } from '../src/database/database';

export default function Index() {
  const [dbReady, setDbReady] = useState(false);

  useEffect(() => {
    // Initialiser la base de données au démarrage
    const initializeApp = async () => {
      try {
        await initDatabase();
        setDbReady(true);
      } catch (error) {
        console.log('Note: DB initialization may fail on web, continuing...', error);
        setDbReady(true); // Continuer même si la DB échoue (pour le web)
      }
    };

    initializeApp();
  }, []);

  // Afficher un écran de chargement pendant l'initialisation
  if (!dbReady) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC' }}>
        <ActivityIndicator size="large" color="#6366F1" />
      </View>
    );
  }

  // Redirection vers l'écran de connexion une fois prêt
  return <Redirect href="/login" />;
}