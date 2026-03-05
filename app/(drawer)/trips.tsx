import React, { useState, useEffect, useCallback } from 'react';
import { 
  View, 
  Text, 
  TouchableOpacity, 
  StyleSheet, 
  Alert,
  ActivityIndicator,
  Platform,
  FlatList
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TripService, { Trip, TripType } from '../../src/services/tripService';
import NetInfo from '@react-native-community/netinfo';

export default function TripsScreen() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<TripType>('personnel');
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [lastDoc, setLastDoc] = useState<any>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [page, setPage] = useState(0);

  // Charger le thème
  useEffect(() => {
    const loadTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem('user_theme');
        setIsDarkMode(savedTheme === 'dark');
      } catch (error) {
        console.error('Erreur chargement thème:', error);
      }
    };
    loadTheme();
  }, []);

  // Vérifier la connexion réseau
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      setIsOnline(state.isConnected ?? false);
    });
    
    return () => unsubscribe();
  }, []);

  const loadTrips = useCallback(async (reset = false) => {
    if (!user?.uid) {
      console.log('❌ Utilisateur non connecté');
      return;
    }

    if (reset) {
      setLoading(true);
      setLastDoc(null);
      setPage(0);
    } else {
      setLoadingMore(true);
    }

    try {
      console.log(`🔄 Chargement trajets (${activeTab}) - Page: ${page}, En ligne: ${isOnline}`);
      
      const result = await TripService.getUserTripsWithShared(
        user.uid,
        activeTab,
        reset ? null : lastDoc,
        10
      );

      if (reset) {
        setTrips(result.trips);
      } else {
        setTrips(prev => [...prev, ...result.trips]);
      }

      setLastDoc(result.lastDoc);
      setHasMore(result.trips.length === 10);
      setPage(prev => prev + 1);
      
      console.log(`✅ ${result.trips.length} trajets chargés`);
    } catch (error) {
      console.error('❌ Erreur chargement trajets:', error);
    } finally {
      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  }, [user, activeTab, lastDoc, isOnline, page]);

  useEffect(() => {
    loadTrips(true);
  }, [activeTab]);

  const onRefresh = () => {
    setRefreshing(true);
    loadTrips(true);
  };

  const handleLoadMore = () => {
    if (!loadingMore && hasMore && lastDoc) {
      loadTrips(false);
    }
  };

  const handleAddTrip = () => {
    router.push('/(drawer)/add-trip');
  };

  const handleTripPress = (tripId: string) => {
    router.push(`/trip-details/${tripId}`);
  };

  const handleDeleteTrip = async (tripId: string, tripName: string) => {
    try {
      const success = await TripService.deleteTrip(tripId);
      if (success) {
        // Mettre à jour localement
        setTrips(prev => prev.filter(trip => trip.id !== tripId));
        console.log('🗑️ Trajet supprimé:', tripId);
      } else {
        console.error('❌ Impossible de supprimer le trajet');
      }
    } catch (error) {
      console.error('❌ Erreur suppression trajet:', error);
    }
  };

  const formatDate = (date: Date | string | any) => {
    try {
      // Si c'est déjà un objet Date
      if (date instanceof Date) {
        return date.toLocaleDateString('fr-FR', {
          day: 'numeric',
          month: 'short',
          year: 'numeric'
        });
      }
      
      // Si c'est une string, la convertir en Date
      if (typeof date === 'string') {
        const parsedDate = new Date(date);
        if (!isNaN(parsedDate.getTime())) {
          return parsedDate.toLocaleDateString('fr-FR', {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
          });
        }
      }
      
      // Si c'est un timestamp Firestore
      if (date && typeof date === 'object' && date.seconds) {
        const firestoreDate = new Date(date.seconds * 1000);
        return firestoreDate.toLocaleDateString('fr-FR', {
          day: 'numeric',
          month: 'short',
          year: 'numeric'
        });
      }
      
      // Fallback
      return 'Date inconnue';
      
    } catch (error) {
      console.error('Erreur formatage date:', error, date);
      return 'Date invalide';
    }
  };

  const renderTripItem = ({ item }: { item: Trip }) => (
    <TouchableOpacity
      style={[styles.tripCard, isDarkMode && styles.darkTripCard]}
      onPress={() => handleTripPress(item.id!)}
    >
      <View style={styles.tripHeader}>
        <Text style={[styles.tripName, isDarkMode && styles.darkText]}>
          {item.name}
        </Text>
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => handleDeleteTrip(item.id!, item.name)}
        >
          <Ionicons name="trash-outline" size={20} color="#EF4444" />
        </TouchableOpacity>
      </View>
      
      {item.description && (
        <Text style={[styles.tripDescription, isDarkMode && styles.darkSecondaryText]}>
          {item.description}
        </Text>
      )}
      
      <View style={styles.tripFooter}>
        <View style={[
          styles.typeBadge,
          item.type === 'personnel' ? styles.personalBadge : styles.businessBadge,
          isDarkMode && item.type === 'personnel' ? styles.darkPersonalBadge : 
          isDarkMode ? styles.darkBusinessBadge : null
        ]}>
          <Text style={styles.typeText}>
            {item.type === 'personnel' ? 'Personnel' : 'Affaire'}
          </Text>
        </View>
        
        <Text style={[styles.tripDate, isDarkMode && styles.darkSecondaryText]}>
          {formatDate(item.createdAt)}
        </Text>
      </View>
      
      <View style={styles.tripStats}>
        <Ionicons name="location-outline" size={16} color={isDarkMode ? "#94A3B8" : "#666"} />
        <Text style={[styles.statsText, isDarkMode && styles.darkSecondaryText]}>
          {item.positionsCount} position{item.positionsCount !== 1 ? 's' : ''}
        </Text>
        {!item.synced && (
          <View style={styles.offlineBadge}>
            <Ionicons name="cloud-offline-outline" size={12} color="#FFF" />
            <Text style={styles.offlineText}>Hors ligne</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  const renderFooter = () => {
    if (!loadingMore) return null;
    
    return (
      <View style={styles.footerLoader}>
        <ActivityIndicator size="small" color={isDarkMode ? "#60A5FA" : "#3B82F6"} />
        <Text style={[styles.footerText, isDarkMode && styles.darkSecondaryText]}>
          Chargement...
        </Text>
      </View>
    );
  };

  const renderEmptyList = () => {
    if (loading) {
      return (
        <View style={styles.emptyState}>
          <ActivityIndicator size="large" color={isDarkMode ? "#60A5FA" : "#3B82F6"} />
          <Text style={[styles.emptyStateText, isDarkMode && styles.darkSecondaryText]}>
            Chargement des trajets...
          </Text>
        </View>
      );
    }

    return (
      <View style={styles.emptyState}>
        <Ionicons name="map-outline" size={64} color={isDarkMode ? "#475569" : "#94A3B8"} />
        <Text style={[styles.emptyStateTitle, isDarkMode && styles.darkText]}>
          Aucun trajet {activeTab === 'personnel' ? 'personnel' : 'd\'affaire'}
        </Text>
        <Text style={[styles.emptyStateText, isDarkMode && styles.darkSecondaryText]}>
          Commencez par créer votre premier trajet
        </Text>
        <TouchableOpacity
          style={styles.addEmptyButton}
          onPress={handleAddTrip}
        >
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={styles.addEmptyButtonText}>Créer un trajet</Text>
        </TouchableOpacity>
      </View>
    );
  };

  // Styles dynamiques selon le thème
  const containerStyle = isDarkMode ? styles.darkContainer : styles.container;
  const headerStyle = isDarkMode ? styles.darkHeader : styles.header;
  const tabContainerStyle = isDarkMode ? styles.darkTabContainer : styles.tabContainer;
  const tabTextStyle = isDarkMode ? styles.darkTabText : styles.tabText;
  const activeTabStyle = isDarkMode ? styles.darkActiveTab : styles.activeTab;
  const activeTabTextStyle = isDarkMode ? styles.darkActiveTabText : styles.activeTabText;

  return (
    <View style={containerStyle}>
      {/* Header avec indicateur de connexion */}
      <View style={headerStyle}>
        <View style={styles.headerTop}>
          <Text style={[styles.title, isDarkMode && styles.darkText]}>
            Mes Trajets
          </Text>
          {!isOnline && (
            <View style={styles.offlineIndicator}>
              <Ionicons name="cloud-offline-outline" size={16} color="#FFFFFF" />
              <Text style={styles.offlineIndicatorText}>Hors ligne</Text>
            </View>
          )}
        </View>
        <Text style={[styles.subtitle, isDarkMode && styles.darkSecondaryText]}>
          {trips.length} trajet{trips.length !== 1 ? 's' : ''} {activeTab === 'personnel' ? 'personnel' : 'd\'affaire'}
        </Text>
      </View>

      {/* Onglets */}
      <View style={tabContainerStyle}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'personnel' && activeTabStyle]}
          onPress={() => setActiveTab('personnel')}
        >
          <Ionicons 
            name="person" 
            size={20} 
            color={activeTab === 'personnel' ? 
              (isDarkMode ? "#60A5FA" : "#3B82F6") : 
              (isDarkMode ? "#94A3B8" : "#64748B")} 
          />
          <Text style={[
            tabTextStyle,
            activeTab === 'personnel' && activeTabTextStyle
          ]}>
            Personnels
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.tab, activeTab === 'affaire' && activeTabStyle]}
          onPress={() => setActiveTab('affaire')}
        >
          <Ionicons 
            name="briefcase" 
            size={20} 
            color={activeTab === 'affaire' ? 
              (isDarkMode ? "#60A5FA" : "#3B82F6") : 
              (isDarkMode ? "#94A3B8" : "#64748B")} 
          />
          <Text style={[
            tabTextStyle,
            activeTab === 'affaire' && activeTabTextStyle
          ]}>
            Affaires
          </Text>
        </TouchableOpacity>
      </View>

      {/* Liste des trajets avec FlatList */}
      <FlatList
        data={trips}
        renderItem={renderTripItem}
        keyExtractor={(item) => item.id!}
        contentContainerStyle={styles.listContainer}
        onRefresh={onRefresh}
        refreshing={refreshing}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.5}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={renderEmptyList}
        showsVerticalScrollIndicator={false}
      />

      {/* Bouton d'ajout */}
      <TouchableOpacity 
        style={styles.addButton} 
        onPress={handleAddTrip}
      >
        <Ionicons name="add" size={24} color="#FFFFFF" />
        <Text style={styles.addButtonText}>Nouveau Trajet</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  // Styles pour mode clair
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  subtitle: {
    fontSize: 16,
    color: '#64748B',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    padding: 4,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 2,
    }),
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
  },
  activeTab: {
    backgroundColor: '#EFF6FF',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
    marginLeft: 8,
  },
  activeTabText: {
    color: '#3B82F6',
  },
  tripCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 2,
    }),
  },
  
  // Styles pour mode sombre
  darkContainer: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  darkHeader: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  darkText: {
    color: '#F1F5F9',
  },
  darkSecondaryText: {
    color: '#94A3B8',
  },
  darkTabContainer: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    padding: 4,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.2,
      shadowRadius: 4,
      elevation: 2,
    }),
  },
  darkTabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94A3B8',
    marginLeft: 8,
  },
  darkActiveTab: {
    backgroundColor: '#1E40AF',
  },
  darkActiveTabText: {
    color: '#60A5FA',
  },
  darkTripCard: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.2,
      shadowRadius: 4,
      elevation: 2,
    }),
  },
  darkPersonalBadge: {
    backgroundColor: '#1E40AF',
  },
  darkBusinessBadge: {
    backgroundColor: '#075985',
  },
  
  // Styles communs
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  offlineIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F59E0B',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  offlineIndicatorText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  listContainer: {
    padding: 16,
    paddingBottom: 100,
  },
  tripHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  tripName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1E293B',
    flex: 1,
  },
  deleteButton: {
    padding: 4,
    marginLeft: 8,
  },
  tripDescription: {
    fontSize: 14,
    color: '#64748B',
    marginBottom: 12,
    lineHeight: 20,
  },
  tripFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  typeBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  personalBadge: {
    backgroundColor: '#EFF6FF',
  },
  businessBadge: {
    backgroundColor: '#F0F9FF',
  },
  typeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3B82F6',
  },
  tripDate: {
    fontSize: 14,
    color: '#64748B',
  },
  tripStats: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statsText: {
    fontSize: 14,
    color: '#64748B',
    marginLeft: 4,
    marginRight: 8,
  },
  offlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F59E0B',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  offlineText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  footerLoader: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  footerText: {
    fontSize: 14,
    color: '#64748B',
    marginLeft: 8,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 48,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#64748B',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 16,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  addEmptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3B82F6',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  addEmptyButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3B82F6',
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
    padding: 16,
    borderRadius: 12,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 4px 12px rgba(59, 130, 246, 0.5)'
    } : {
      shadowColor: '#3B82F6',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 6,
    }),
  },
  addButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
});