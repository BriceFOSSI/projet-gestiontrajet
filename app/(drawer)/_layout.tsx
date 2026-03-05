import { Drawer } from 'expo-router/drawer';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { Redirect } from 'expo-router';
import { 
  ActivityIndicator, 
  View, 
  Text, 
  StyleSheet,
  useColorScheme 
} from 'react-native';

export default function DrawerLayout() {
  const { user, isLoading } = useAuth();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  // Styles dynamiques basés sur le thème
  const styles = createStyles(isDark);

  // État de chargement
  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={isDark ? "#60A5FA" : "#3B82F6"} />
        <Text style={styles.loadingText}>Chargement de la session...</Text>
      </View>
    );
  }

  // Redirection si non authentifié
  if (!user) {
    return <Redirect href="/login" />;
  }

  return (
    <Drawer
      screenOptions={({ route }) => ({
        headerShown: true,
        drawerActiveTintColor: isDark ? "#60A5FA" : "#3B82F6",
        drawerInactiveTintColor: isDark ? "#94A3B8" : "#64748B",
        drawerLabelStyle: styles.drawerLabel,
        headerStyle: {
          backgroundColor: isDark ? "#1E293B" : "#3B82F6",
        },
        headerTintColor: "#FFFFFF",
        headerTitleStyle: styles.headerTitle,
        drawerStyle: {
          backgroundColor: isDark ? "#0F172A" : "#FFFFFF",
          width: 280,
        },
        drawerItemStyle: styles.drawerItemStyle,
        drawerActiveBackgroundColor: isDark ? "rgba(96, 165, 250, 0.15)" : "rgba(59, 130, 246, 0.1)",
        drawerType: 'front',
        swipeEnabled: true,
        swipeEdgeWidth: 50,
        sceneContainerStyle: {
          backgroundColor: isDark ? "#0F172A" : "#F8FAFC",
        },
      })}
    >
      <Drawer.Screen
        name="trips"
        options={{
          title: 'Mes Trajets',
          drawerLabel: 'Mes Trajets',
          drawerIcon: ({ color, size }) => (
            <Ionicons name="map-outline" size={size} color={color} />
          ),
          headerTitle: 'Mes Trajets',
        }}
      />
      
      <Drawer.Screen
        name="add-trip"
        options={{
          title: 'Ajouter Trajet',
          drawerLabel: 'Ajouter Trajet',
          drawerIcon: ({ color, size }) => (
            <Ionicons name="add-circle-outline" size={size} color={color} />
          ),
          headerTitle: 'Ajouter un Trajet',
        }}
      />
      
      <Drawer.Screen
        name="settings"
        options={{
          title: 'Paramètres',
          drawerLabel: 'Paramètres',
          drawerIcon: ({ color, size }) => (
            <Ionicons name="settings-outline" size={size} color={color} />
          ),
          headerTitle: 'Paramètres',
        }}
      />

      {/* Écrans cachés du drawer */}
      <Drawer.Screen
        name="trip-details/[id]"
        options={{
          drawerLabel: () => null,
          drawerItemStyle: { display: 'none' },
          title: 'Détails du trajet',
          headerShown: true,
        }}
      />
    </Drawer>
  );
}

const createStyles = (isDark: boolean) => StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: isDark ? "#0F172A" : "#F8FAFC",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: isDark ? "#94A3B8" : "#64748B",
  },
  drawerLabel: {
    fontSize: 16,
    fontWeight: '500',
    marginLeft: -16,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  drawerItemStyle: {
    borderRadius: 8,
    marginHorizontal: 8,
    marginVertical: 2,
  },
});