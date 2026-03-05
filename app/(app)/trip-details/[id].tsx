import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { 
  ActivityIndicator, 
  ScrollView, 
  StyleSheet, 
  Text, 
  TouchableOpacity, 
  View, 
  Alert,
  Modal,
  TextInput,
  FlatList
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import TripService, { Trip, Position, SharedTrip } from '../../../src/services/tripService';
import WebMap from '../../components/WebMap';

export default function TripDetails() {
  const { id } = useLocalSearchParams();
  const { user } = useAuth();
  
  const [trip, setTrip] = useState<Trip | null>(null);
  const [positions, setPositions] = useState<Position[]>([]);
  const [shares, setShares] = useState<SharedTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');
  
  // États pour le partage
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareEmail, setShareEmail] = useState('');
  const [sharing, setSharing] = useState(false);
  const [removingShare, setRemovingShare] = useState<string | null>(null);

  const tripId = Array.isArray(id) ? id[0] : id;

  useEffect(() => {
    loadTripData();
    
    // Charger les partages si l'utilisateur est propriétaire
    if (user?.uid && trip && trip.ownerId === user.uid) {
      loadShares();
    }
  }, [tripId, user?.uid, trip?.ownerId]);

  const loadTripData = async () => {
    try {
      setLoading(true);
      setError('');
      
      if (!tripId) {
        setError('ID de trajet non valide');
        return;
      }

      console.log('🔄 Chargement du trajet depuis Firebase:', tripId);

      // Charger le trajet depuis TripService
      const tripData = await TripService.getTrip(tripId);
      
      if (!tripData) {
        setError('Trajet non trouvé');
        return;
      }

      // Vérifier les permissions
      if (user?.uid) {
        const isOwner = tripData.ownerId === user.uid;
        const isShared = tripData.sharedWith?.includes(user.uid) || false;
        
        if (!isOwner && !isShared) {
          setError('Vous n\'avez pas accès à ce trajet');
          return;
        }
      }

      // Charger les positions
      const positionsData = await TripService.getTripPositions(tripId);

      setTrip(tripData);
      setPositions(positionsData || []);
      
    } catch (error) {
      console.error('❌ Erreur chargement trajet:', error);
      setError('Erreur lors du chargement du trajet');
    } finally {
      setLoading(false);
    }
  };

  const loadShares = async () => {
    if (!tripId || !user?.uid) return;
    
    try {
      const sharesData = await TripService.getTripShares(tripId);
      setShares(sharesData);
    } catch (error) {
      console.error('❌ Erreur chargement partages:', error);
    }
  };

  const handleShareTrip = async () => {
    if (!shareEmail.trim() || !user?.uid || !tripId) {
      Alert.alert('Erreur', 'Veuillez entrer une adresse email valide');
      return;
    }

    setSharing(true);
    try {
      const result = await TripService.shareTrip(tripId, user.uid, shareEmail);
      
      if (result.success) {
        Alert.alert('Succès', result.message);
        setShareEmail('');
        setShowShareModal(false);
        loadShares(); // Recharger la liste des partages
      } else {
        Alert.alert('Erreur', result.message);
      }
    } catch (error: any) {
      Alert.alert('Erreur', 'Impossible de partager le trajet');
      console.error('❌ Erreur partage:', error);
    } finally {
      setSharing(false);
    }
  };

  const handleRemoveShare = async (targetUserId: string, targetName: string) => {
    if (!user?.uid || !tripId) return;
    
    Alert.alert(
      'Retirer le partage',
      `Êtes-vous sûr de vouloir retirer l'accès à ${targetName} ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Retirer',
          style: 'destructive',
          onPress: async () => {
            setRemovingShare(targetUserId);
            try {
              const result = await TripService.removeShare(tripId, user.uid, targetUserId);
              
              if (result.success) {
                Alert.alert('Succès', result.message);
                loadShares(); // Recharger la liste des partages
              } else {
                Alert.alert('Erreur', result.message);
              }
            } catch (error) {
              Alert.alert('Erreur', 'Impossible de retirer le partage');
              console.error('❌ Erreur retrait partage:', error);
            } finally {
              setRemovingShare(null);
            }
          }
        }
      ]
    );
  };

  const handleDeleteTrip = async () => {
    if (!tripId || !user?.uid) return;
    
    Alert.alert(
      'Supprimer le trajet',
      `Êtes-vous sûr de vouloir supprimer "${trip?.name}" ? Cette action est irréversible.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              const success = await TripService.deleteTrip(tripId);
              
              if (success) {
                Alert.alert('Succès', 'Trajet supprimé avec succès');
                router.replace('/(drawer)/trips');
              } else {
                Alert.alert('Erreur', 'Impossible de supprimer le trajet');
              }
            } catch (error) {
              Alert.alert('Erreur', 'Impossible de supprimer le trajet');
              console.error('❌ Erreur suppression trajet:', error);
            }
          }
        }
      ]
    );
  };

  const handleBack = () => {
    router.back();
  };

  const handleRetry = () => {
    loadTripData();
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={handleBack}>
            <Ionicons name="arrow-back" size={24} color="#3b82f6" />
          </TouchableOpacity>
          <Text style={styles.title}>Détails du trajet</Text>
        </View>
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color="#3b82f6" />
          <Text style={styles.loadingText}>Chargement du trajet...</Text>
        </View>
      </View>
    );
  }

  if (error || !trip) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={handleBack}>
            <Ionicons name="arrow-back" size={24} color="#3b82f6" />
          </TouchableOpacity>
          <Text style={styles.title}>Détails du trajet</Text>
        </View>
        <View style={styles.centerContent}>
          <Ionicons name="warning-outline" size={64} color="#ef4444" />
          <Text style={styles.errorText}>{error || 'Trajet non trouvé'}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={handleRetry}>
            <Text style={styles.retryButtonText}>Réessayer</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.backButtonFull} onPress={handleBack}>
            <Text style={styles.backButtonText}>Retour aux trajets</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const isOwner = user?.uid === trip.ownerId;
  const isShared = trip.isShared || false;

  return (
    <View style={styles.container}>
      {/* Header avec bouton retour */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={handleBack}>
          <Ionicons name="arrow-back" size={24} color="#3b82f6" />
        </TouchableOpacity>
        <Text style={styles.title}>Détails du trajet</Text>
        {isOwner && (
          <TouchableOpacity style={styles.deleteHeaderButton} onPress={handleDeleteTrip}>
            <Ionicons name="trash-outline" size={22} color="#ef4444" />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Informations du trajet */}
        <View style={styles.tripInfo}>
          <View style={styles.tripHeaderRow}>
            <Text style={styles.tripName}>{trip.name}</Text>
            {isShared && (
              <View style={styles.sharedBadge}>
                <Ionicons name="share-outline" size={14} color="#FFFFFF" />
                <Text style={styles.sharedBadgeText}>Partagé</Text>
              </View>
            )}
          </View>
          
          {trip.description && (
            <Text style={styles.tripDescription}>{trip.description}</Text>
          )}
          
          <View style={styles.metaInfo}>
            <View style={styles.metaItem}>
              <Ionicons name="location" size={16} color="#64748b" />
              <Text style={styles.metaText}>
                {positions.length} position{positions.length !== 1 ? 's' : ''}
              </Text>
            </View>
            
            <View style={[
              styles.typeBadge,
              trip.type === 'personnel' ? styles.personalBadge : styles.businessBadge
            ]}>
              <Text style={styles.typeText}>
                {trip.type === 'personnel' ? 'Personnel' : 'Affaire'}
              </Text>
            </View>
            
            <View style={styles.metaItem}>
              <Ionicons name="calendar" size={16} color="#64748b" />
              <Text style={styles.metaText}>
                {new Date(trip.createdAt).toLocaleDateString('fr-FR')}
              </Text>
            </View>
            
            {!trip.synced && (
              <View style={styles.offlineBadge}>
                <Ionicons name="cloud-offline-outline" size={12} color="#FFFFFF" />
                <Text style={styles.offlineText}>Hors ligne</Text>
              </View>
            )}
          </View>
        </View>

        {/* Carte */}
        <View style={styles.mapContainer}>
          <Text style={styles.sectionTitle}>Carte du trajet</Text>
          {positions.length > 0 ? (
            <WebMap positions={positions} />
          ) : (
            <View style={styles.emptyMap}>
              <Ionicons name="map-outline" size={48} color="#94a3b8" />
              <Text style={styles.emptyMapText}>Aucune position enregistrée</Text>
            </View>
          )}
        </View>

        {/* Statistiques */}
        <View style={styles.stats}>
          <Text style={styles.sectionTitle}>Statistiques</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{positions.length}</Text>
              <Text style={styles.statLabel}>Points GPS</Text>
            </View>
            
            {positions.length >= 2 && (
              <>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>
                    {new Date(positions[0].timestamp).toLocaleTimeString('fr-FR', {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </Text>
                  <Text style={styles.statLabel}>Début</Text>
                </View>
                
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>
                    {new Date(positions[positions.length - 1].timestamp).toLocaleTimeString('fr-FR', {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </Text>
                  <Text style={styles.statLabel}>Fin</Text>
                </View>
                
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>
                    {calculateDuration(positions)}
                  </Text>
                  <Text style={styles.statLabel}>Durée</Text>
                </View>
              </>
            )}
          </View>
        </View>

        {/* Gestion des partages (visible seulement pour le propriétaire) */}
        {isOwner && (
          <View style={styles.sharesContainer}>
            <View style={styles.sharesHeader}>
              <Text style={styles.sectionTitle}>Personnes ayant accès</Text>
              <TouchableOpacity 
                style={styles.addShareButton}
                onPress={() => setShowShareModal(true)}
              >
                <Ionicons name="person-add" size={20} color="#3b82f6" />
                <Text style={styles.addShareButtonText}>Partager</Text>
              </TouchableOpacity>
            </View>
            
            {shares.length > 0 ? (
              <FlatList
                data={shares}
                keyExtractor={(item) => item.targetUserId}
                scrollEnabled={false}
                renderItem={({ item }) => (
                  <View style={styles.shareItem}>
                    <View style={styles.shareInfo}>
                      <Ionicons name="person-circle" size={32} color="#64748b" />
                      <View style={styles.shareDetails}>
                        <Text style={styles.shareName}>
                          {item.targetName || item.targetEmail}
                        </Text>
                        <Text style={styles.shareEmail}>{item.targetEmail}</Text>
                        <Text style={styles.shareDate}>
                          Partagé le {new Date(item.sharedAt).toLocaleDateString('fr-FR')}
                        </Text>
                      </View>
                    </View>
                    
                    <TouchableOpacity
                      style={[
                        styles.removeShareButton,
                        removingShare === item.targetUserId && styles.removeShareButtonDisabled
                      ]}
                      onPress={() => handleRemoveShare(item.targetUserId, item.targetName || item.targetEmail)}
                      disabled={removingShare === item.targetUserId}
                    >
                      {removingShare === item.targetUserId ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <>
                          <Ionicons name="close" size={16} color="#ffffff" />
                          <Text style={styles.removeShareButtonText}>Retirer</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
              />
            ) : (
              <View style={styles.emptyShares}>
                <Ionicons name="people-outline" size={48} color="#94a3b8" />
                <Text style={styles.emptySharesText}>
                  Aucune personne n'a accès à ce trajet
                </Text>
                <Text style={styles.emptySharesSubtext}>
                  Utilisez le bouton "Partager" pour donner accès à d'autres utilisateurs
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Si c'est un trajet partagé, montrer qui l'a partagé */}
        {isShared && !isOwner && trip.sharedBy && (
          <View style={styles.sharedInfo}>
            <Ionicons name="share-outline" size={20} color="#3b82f6" />
            <Text style={styles.sharedInfoText}>
              Ce trajet vous a été partagé par {trip.sharedBy}
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Modal de partage */}
      <Modal
        visible={showShareModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowShareModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Partager le trajet</Text>
            <Text style={styles.modalDescription}>
              Entrez l'adresse email de la personne avec qui vous souhaitez partager ce trajet
            </Text>
            
            <TextInput
              style={styles.emailInput}
              placeholder="exemple@email.com"
              value={shareEmail}
              onChangeText={setShareEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
            />
            
            <View style={styles.modalButtons}>
              <TouchableOpacity 
                style={styles.cancelButton}
                onPress={() => setShowShareModal(false)}
              >
                <Text style={styles.cancelButtonText}>Annuler</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.shareButton, (!shareEmail.trim() || sharing) && styles.shareButtonDisabled]}
                onPress={handleShareTrip}
                disabled={!shareEmail.trim() || sharing}
              >
                {sharing ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.shareButtonText}>Partager</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// Fonction utilitaire pour calculer la durée
const calculateDuration = (positions: Position[]): string => {
  if (positions.length < 2) return '0 min';
  
  const start = new Date(positions[0].timestamp);
  const end = new Date(positions[positions.length - 1].timestamp);
  const durationMs = end.getTime() - start.getTime();
  const durationMinutes = Math.floor(durationMs / (1000 * 60));
  
  if (durationMinutes < 60) {
    return `${durationMinutes} min`;
  } else {
    const hours = Math.floor(durationMinutes / 60);
    const minutes = durationMinutes % 60;
    return `${hours}h${minutes > 0 ? `${minutes}min` : ''}`;
  }
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  backButton: {
    padding: 8,
  },
  deleteHeaderButton: {
    padding: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e293b',
    marginLeft: 8,
    flex: 1,
  },
  content: {
    flex: 1,
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#64748b',
    textAlign: 'center',
  },
  errorText: {
    fontSize: 18,
    color: '#ef4444',
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 24,
  },
  tripInfo: {
    backgroundColor: '#FFFFFF',
    padding: 24,
    marginBottom: 1,
  },
  tripHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  tripName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1e293b',
    flex: 1,
  },
  sharedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3b82f6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginLeft: 12,
  },
  sharedBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  tripDescription: {
    fontSize: 16,
    color: '#64748b',
    marginBottom: 20,
    lineHeight: 22,
  },
  metaInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 12,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 14,
    color: '#64748b',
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
  mapContainer: {
    backgroundColor: '#FFFFFF',
    padding: 24,
    marginBottom: 1,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 16,
  },
  emptyMap: {
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
  },
  emptyMapText: {
    marginTop: 12,
    fontSize: 16,
    color: '#64748b',
    textAlign: 'center',
  },
  stats: {
    backgroundColor: '#FFFFFF',
    padding: 24,
    marginBottom: 1,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 16,
  },
  statItem: {
    alignItems: 'center',
    minWidth: 80,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#3b82f6',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
  },
  sharesContainer: {
    backgroundColor: '#FFFFFF',
    padding: 24,
    marginBottom: 1,
  },
  sharesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  addShareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addShareButtonText: {
    color: '#3b82f6',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
  shareItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  shareInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  shareDetails: {
    marginLeft: 12,
    flex: 1,
  },
  shareName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 2,
  },
  shareEmail: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 2,
  },
  shareDate: {
    fontSize: 12,
    color: '#94a3b8',
  },
  removeShareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ef4444',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginLeft: 12,
  },
  removeShareButtonDisabled: {
    opacity: 0.7,
  },
  removeShareButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
  emptyShares: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptySharesText: {
    fontSize: 16,
    color: '#64748b',
    marginTop: 12,
    marginBottom: 4,
  },
  emptySharesSubtext: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
    lineHeight: 20,
  },
  sharedInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    padding: 16,
    margin: 24,
    borderRadius: 12,
    gap: 12,
  },
  sharedInfoText: {
    fontSize: 14,
    color: '#3b82f6',
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 8,
  },
  modalDescription: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 20,
    lineHeight: 20,
  },
  emailInput: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 20,
    backgroundColor: '#f8fafc',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  cancelButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  cancelButtonText: {
    color: '#64748b',
    fontSize: 16,
    fontWeight: '600',
  },
  shareButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  shareButtonDisabled: {
    opacity: 0.5,
  },
  shareButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  retryButton: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 16,
  },
  backButtonFull: {
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  backButtonText: {
    color: '#3b82f6',
    fontWeight: '600',
    fontSize: 16,
  },
});