import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import TripService, { TripType } from '../../src/services/tripService';
import { useAuth } from '../context/AuthContext';

export default function AddTripScreen() {
  const { user } = useAuth();
  const [tripName, setTripName] = useState('');
  const [tripDescription, setTripDescription] = useState('');
  const [tripType, setTripType] = useState<TripType>('personnel');
  const [isRecording, setIsRecording] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [hasRecorded, setHasRecorded] = useState(false);
  const [positions, setPositions] = useState<{latitude: number, longitude: number}[]>([]);
  const [currentTripId, setCurrentTripId] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string>('');
  const [hasPermission, setHasPermission] = useState<boolean>(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  
  const positionInterval = useRef<NodeJS.Timeout | null>(null);
  const timerInterval = useRef<NodeJS.Timeout | null>(null);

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

  // Demander la permission de localisation
  useEffect(() => {
    const requestLocationPermission = async () => {
      try {
        console.log('📍 Demande de permission de localisation...');
        
        const { status } = await Location.requestForegroundPermissionsAsync();
        
        if (status !== 'granted') {
          setLocationError('Permission de localisation refusée');
          setHasPermission(false);
          return false;
        }
        
        console.log('✅ Permission de localisation accordée');
        setHasPermission(true);
        setLocationError('');
        return true;
      } catch (error) {
        console.error('❌ Erreur permission localisation:', error);
        setLocationError('Erreur lors de la demande de permission');
        setHasPermission(false);
        return false;
      }
    };

    requestLocationPermission();

    // Nettoyer à la fermeture
    return () => {
      if (positionInterval.current) {
        clearInterval(positionInterval.current);
      }
      if (timerInterval.current) {
        clearInterval(timerInterval.current);
      }
    };
  }, []);

  // Formater le temps d'enregistrement
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Fonction pour obtenir et sauvegarder une position pour un trajet spécifique
  const getCurrentPositionForTrip = async (tripId: string) => {
    console.log('=== DÉBUT getCurrentPositionForTrip ===');
    console.log('TripId reçu:', tripId);
    
    try {
      console.log('📍 Tentative de récupération position GPS...');
      
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.BestForNavigation,
        timeout: 15000,
      });
      
      const newPosition = { 
        latitude: location.coords.latitude, 
        longitude: location.coords.longitude 
      };
      
      console.log('📍 Position GPS obtenue:', newPosition);
      
      // Ajouter à la liste locale
      setPositions(prev => [...prev, newPosition]);
      console.log('📊 Liste positions locale mise à jour');
      
      // Sauvegarder la position sur Firestore
      console.log('💾 Appel TripService.addPositions...');
      await TripService.addPositions(tripId, [newPosition]);
      console.log('✅ Position sauvegardée');
      
      setLocationError('');
      console.log('=== FIN getCurrentPositionForTrip (succès) ===');
      return true;
      
    } catch (error: any) {
      console.error('❌ Erreur getCurrentPositionForTrip:');
      console.error('Message:', error.message);
      setLocationError(`Erreur GPS: ${error.message}`);
      console.log('=== FIN getCurrentPositionForTrip (erreur) ===');
      return false;
    }
  };

  // Fonction originale (maintenue pour compatibilité)
  const getCurrentPosition = async () => {
    console.log('=== DÉBUT getCurrentPosition ===');
    console.log('currentTripId:', currentTripId);
    
    if (!currentTripId) {
      console.error('❌ currentTripId est null/undefined');
      return false;
    }
    
    return await getCurrentPositionForTrip(currentTripId);
  };

  // Démarrer l'enregistrement
  const startRecording = async () => {
    if (!tripName.trim()) {
      setLocationError('Veuillez donner un nom à votre trajet');
      return;
    }

    if (!hasPermission) {
      setLocationError('Permission de localisation requise');
      return;
    }

    if (!user?.uid) {
      setLocationError('Vous devez être connecté');
      return;
    }

    try {
      setLocationError('');
      console.log('🎥 Début enregistrement GPS...');
      console.log('Type de trajet:', tripType);
      
      // Créer le trajet dans Firestore/SQLite
      const tripId = await TripService.createTrip(
        user.uid,
        tripName.trim(),
        tripDescription.trim(),
        tripType
      );
      
      console.log(`✅ Trajet créé avec ID: ${tripId}`);
      
      // Garder une référence locale (setState est asynchrone!)
      const currentId = tripId;
      setCurrentTripId(currentId); // Pour le reste du composant
      
      // Obtenir la première position avec l'ID local
      console.log('📍 Obtention première position...');
      const firstPositionSuccess = await getCurrentPositionForTrip(currentId);
      
      if (!firstPositionSuccess) {
        throw new Error('Impossible d\'obtenir la première position');
      }
      
      // Démarrer l'enregistrement périodique avec l'ID local
      positionInterval.current = setInterval(() => {
        getCurrentPositionForTrip(currentId);
      }, 5000);
      
      // Démarrer le chronomètre
      setRecordingTime(0);
      timerInterval.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
      
      setIsRecording(true);
      setHasRecorded(true);
      
      console.log('✅ Enregistrement GPS démarré');
      
    } catch (error: any) {
      console.error('❌ Erreur démarrage enregistrement:', error);
      setLocationError(error.message || 'Impossible de démarrer l\'enregistrement');
      
      // Nettoyer en cas d'erreur
      if (positionInterval.current) {
        clearInterval(positionInterval.current);
      }
      if (timerInterval.current) {
        clearInterval(timerInterval.current);
      }
    }
  };

  // Arrêter l'enregistrement
  const stopRecording = () => {
    console.log('⏹️ Arrêt enregistrement GPS');
    
    if (positionInterval.current) {
      clearInterval(positionInterval.current);
      positionInterval.current = null;
    }
    
    if (timerInterval.current) {
      clearInterval(timerInterval.current);
      timerInterval.current = null;
    }
    
    setIsRecording(false);
    setLocationError('');
  };

  // Sauvegarder le trajet
  const saveTrip = async () => {
    if (positions.length === 0) {
      setLocationError('Aucune position enregistrée');
      return;
    }

    setIsSaving(true);
    setLocationError('');

    try {
      console.log('💾 Début sauvegarde du trajet...');
      console.log('📍 Positions enregistrées:', positions.length);
      console.log('⏱️ Temps d\'enregistrement:', formatTime(recordingTime));

      if (!currentTripId) {
        throw new Error('Aucun trajet en cours');
      }

      // Vérifier le trajet dans la base
      const existingTrip = await TripService.getTrip(currentTripId);
      
      if (!existingTrip) {
        throw new Error('Trajet non trouvé');
      }

      // Synchroniser les données locales avec Firestore
      if (user?.uid) {
        console.log('🔄 Synchronisation des données...');
        await TripService.syncLocalData(user.uid);
      }

      // Réinitialiser l'interface
      setTripName('');
      setTripDescription('');
      setPositions([]);
      setCurrentTripId(null);
      setHasRecorded(false);
      setRecordingTime(0);

      // Message de succès
      Alert.alert(
        'Succès',
        `Trajet "${existingTrip.name}" sauvegardé avec ${positions.length} positions`,
        [
          {
            text: 'Voir mes trajets',
            onPress: () => router.push('/(drawer)/trips')
          },
          {
            text: 'Ajouter un autre',
            style: 'cancel'
          }
        ]
      );
      
    } catch (error: any) {
      console.error('💥 Erreur sauvegarde trajet:', error);
      setLocationError(error.message || 'Impossible de sauvegarder le trajet');
    } finally {
      setIsSaving(false);
    }
  };

  // Annuler l'enregistrement
  const cancelRecording = () => {
    Alert.alert(
      'Annuler l\'enregistrement',
      'Voulez-vous vraiment annuler cet enregistrement ? Toutes les positions seront perdues.',
      [
        { text: 'Non', style: 'cancel' },
        {
          text: 'Oui, annuler',
          style: 'destructive',
          onPress: () => {
            stopRecording();
            setTripName('');
            setTripDescription('');
            setPositions([]);
            setCurrentTripId(null);
            setHasRecorded(false);
            setRecordingTime(0);
          }
        }
      ]
    );
  };

  // Styles dynamiques selon le thème
  const containerStyle = isDarkMode ? styles.darkContainer : styles.container;
  const headerStyle = isDarkMode ? styles.darkHeader : styles.header;
  const formStyle = isDarkMode ? styles.darkForm : styles.form;
  const inputStyle = isDarkMode ? styles.darkInput : styles.input;
  const textStyle = isDarkMode ? styles.darkText : styles.text;
  const secondaryTextStyle = isDarkMode ? styles.darkSecondaryText : styles.secondaryText;

  return (
    <ScrollView style={containerStyle} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={headerStyle}>
        <View style={[styles.logoContainer, isDarkMode && styles.darkLogoContainer]}>
          <Ionicons name="navigate" size={32} color={isDarkMode ? "#60A5FA" : "#3B82F6"} />
        </View>
        <Text style={[styles.title, textStyle]}>Nouveau Trajet</Text>
        <Text style={[styles.subtitle, secondaryTextStyle]}>
          Enregistrez votre parcours GPS
        </Text>
      </View>

      {/* Messages d'erreur/succès */}
      {locationError ? (
        <View style={[
          styles.messageContainer, 
          locationError.includes('✅') || locationError.includes('Succès') ? 
            styles.successMessage : styles.errorMessage
        ]}>
          <Ionicons 
            name={locationError.includes('✅') || locationError.includes('Succès') ? "checkmark-circle" : "alert-circle"} 
            size={20} 
            color={locationError.includes('✅') || locationError.includes('Succès') ? "#22C55E" : "#EF4444"} 
          />
          <Text style={styles.messageText}>{locationError}</Text>
        </View>
      ) : null}

      {/* Formulaire */}
      <View style={formStyle}>
        {/* Nom du trajet */}
        <View style={styles.inputContainer}>
          <Text style={[styles.label, textStyle]}>Nom du trajet *</Text>
          <TextInput
            style={inputStyle}
            placeholder="Ex: Trajet travail, Course..."
            placeholderTextColor={isDarkMode ? "#94A3B8" : "#9CA3AF"}
            value={tripName}
            onChangeText={setTripName}
            editable={!isRecording}
          />
        </View>

        {/* Type de trajet */}
        <View style={styles.inputContainer}>
          <Text style={[styles.label, textStyle]}>Type de trajet *</Text>
          <View style={styles.typeSelector}>
            <TouchableOpacity
              style={[
                styles.typeButton,
                tripType === 'personnel' && styles.typeButtonActive,
                isDarkMode && tripType === 'personnel' && styles.darkTypeButtonActive
              ]}
              onPress={() => setTripType('personnel')}
              disabled={isRecording}
            >
              <Ionicons 
                name="person" 
                size={20} 
                color={tripType === 'personnel' ? 
                  (isDarkMode ? "#FFFFFF" : "#FFFFFF") : 
                  (isDarkMode ? "#94A3B8" : "#64748B")} 
              />
              <Text style={[
                styles.typeButtonText,
                tripType === 'personnel' && styles.typeButtonTextActive,
                isDarkMode && tripType === 'personnel' && styles.darkTypeButtonTextActive
              ]}>
                Personnel
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[
                styles.typeButton,
                tripType === 'affaire' && styles.typeButtonActive,
                isDarkMode && tripType === 'affaire' && styles.darkTypeButtonActive
              ]}
              onPress={() => setTripType('affaire')}
              disabled={isRecording}
            >
              <Ionicons 
                name="briefcase" 
                size={20} 
                color={tripType === 'affaire' ? 
                  (isDarkMode ? "#FFFFFF" : "#FFFFFF") : 
                  (isDarkMode ? "#94A3B8" : "#64748B")} 
              />
              <Text style={[
                styles.typeButtonText,
                tripType === 'affaire' && styles.typeButtonTextActive,
                isDarkMode && tripType === 'affaire' && styles.darkTypeButtonTextActive
              ]}>
                Affaire
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Description */}
        <View style={styles.inputContainer}>
          <Text style={[styles.label, textStyle]}>Description</Text>
          <TextInput
            style={[inputStyle, styles.textArea]}
            placeholder="Description optionnelle..."
            placeholderTextColor={isDarkMode ? "#94A3B8" : "#9CA3AF"}
            value={tripDescription}
            onChangeText={setTripDescription}
            multiline
            numberOfLines={3}
            editable={!isRecording}
          />
        </View>

        {/* Statut permission */}
        {!hasPermission && (
          <View style={styles.warningContainer}>
            <Ionicons name="warning" size={20} color="#F59E0B" />
            <Text style={styles.warningText}>
              Autorisez la localisation pour enregistrer vos trajets
            </Text>
          </View>
        )}

        {/* Statut enregistrement */}
        <View style={[
          styles.recordingStatus,
          isDarkMode && styles.darkRecordingStatus
        ]}>
          <View style={[
            styles.statusIndicator, 
            isRecording ? styles.recordingActive : 
            hasPermission ? styles.ready : styles.notReady
          ]} />
          <Text style={[styles.statusText, secondaryTextStyle]}>
            {isRecording ? `🎥 Enregistrement en cours... (${formatTime(recordingTime)})` : 
             hasPermission ? '✅ Prêt à enregistrer' : '❌ Permission manquante'}
          </Text>
        </View>

        {/* Compteur de positions */}
        {hasRecorded && (
          <View style={[
            styles.positionCounter,
            isDarkMode && styles.darkPositionCounter
          ]}>
            <Ionicons name="location" size={20} color="#3B82F6" />
            <Text style={styles.positionText}>
              {positions.length} position{positions.length !== 1 ? 's' : ''} enregistrée{positions.length !== 1 ? 's' : ''}
            </Text>
            {isRecording && (
              <Text style={[styles.positionSubtext, secondaryTextStyle]}>
                (Nouvelle position toutes les 5 secondes)
              </Text>
            )}
          </View>
        )}

        {/* Boutons d'action */}
        <View style={styles.actions}>
          {!isRecording ? (
            <TouchableOpacity 
              style={[
                styles.button, 
                styles.startButton, 
                (!tripName.trim() || !hasPermission || !user) && styles.buttonDisabled
              ]}
              onPress={startRecording}
              disabled={!tripName.trim() || !hasPermission || !user}
            >
              <Ionicons name="play" size={20} color="#FFFFFF" />
              <Text style={styles.buttonText}>Démarrer l'enregistrement</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity 
              style={[styles.button, styles.stopButton]}
              onPress={stopRecording}
            >
              <Ionicons name="stop" size={20} color="#FFFFFF" />
              <Text style={styles.buttonText}>Arrêter l'enregistrement</Text>
            </TouchableOpacity>
          )}

          {hasRecorded && !isRecording && (
            <>
              <TouchableOpacity 
                style={[
                  styles.button, 
                  styles.saveButton, 
                  (isSaving || positions.length === 0) && styles.buttonDisabled
                ]}
                onPress={saveTrip}
                disabled={isSaving || positions.length === 0}
              >
                {isSaving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="checkmark" size={20} color="#FFFFFF" />
                    <Text style={styles.buttonText}>
                      Sauvegarder ({positions.length} positions)
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.button, styles.cancelButton]}
                onPress={cancelRecording}
                disabled={isSaving}
              >
                <Ionicons name="close" size={20} color="#FFFFFF" />
                <Text style={styles.buttonText}>Annuler</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Instructions */}
        <View style={[
          styles.instructions,
          isDarkMode && styles.darkInstructions
        ]}>
          <Text style={[styles.instructionsTitle, textStyle]}>📋 Instructions :</Text>
          <Text style={[styles.instructionsText, secondaryTextStyle]}>
            • Donnez un nom et sélectionnez un type de trajet{'\n'}
            • Autorisez la localisation{'\n'}
            • Démarrer l'enregistrement{'\n'}
            • Positions enregistrées toutes les 5 secondes{'\n'}
            • Arrêtez puis sauvegardez
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // Styles pour mode clair
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#DBEAFE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 8px 20px rgba(59, 130, 246, 0.3)'
    } : {
      shadowColor: '#3B82F6',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.3,
      shadowRadius: 15,
      elevation: 10,
    }),
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1E293B',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#64748B',
    textAlign: 'center',
  },
  form: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 4px 20px rgba(0, 0, 0, 0.1)'
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.1,
      shadowRadius: 20,
      elevation: 5,
    }),
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 2,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#1E293B',
  },
  text: {
    color: '#1E293B',
  },
  secondaryText: {
    color: '#64748B',
  },
  
  // Styles pour mode sombre
  darkContainer: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  darkHeader: {
    alignItems: 'center',
    marginBottom: 32,
  },
  darkLogoContainer: {
    backgroundColor: '#1E40AF',
  },
  darkForm: {
    backgroundColor: '#1E293B',
    borderRadius: 20,
    padding: 24,
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 4px 20px rgba(0, 0, 0, 0.3)'
    } : {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 20,
      elevation: 5,
    }),
  },
  darkInput: {
    backgroundColor: '#0F172A',
    borderWidth: 2,
    borderColor: '#334155',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#F1F5F9',
  },
  darkText: {
    color: '#F1F5F9',
  },
  darkSecondaryText: {
    color: '#94A3B8',
  },
  darkRecordingStatus: {
    backgroundColor: '#334155',
  },
  darkPositionCounter: {
    backgroundColor: '#1E40AF',
  },
  darkInstructions: {
    backgroundColor: '#0F172A',
    borderLeftColor: '#3B82F6',
  },
  darkTypeButtonActive: {
    backgroundColor: '#1E40AF',
  },
  darkTypeButtonTextActive: {
    color: '#FFFFFF',
  },
  
  // Styles communs
  content: {
    padding: 24,
  },
  messageContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    gap: 8,
  },
  errorMessage: {
    backgroundColor: '#FEF2F2',
    borderLeftWidth: 4,
    borderLeftColor: '#EF4444',
  },
  successMessage: {
    backgroundColor: '#F0FDF4',
    borderLeftWidth: 4,
    borderLeftColor: '#22C55E',
  },
  messageText: {
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  typeSelector: {
    flexDirection: 'row',
    gap: 12,
  },
  typeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    gap: 8,
  },
  typeButtonActive: {
    backgroundColor: '#3B82F6',
  },
  typeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  typeButtonTextActive: {
    color: '#FFFFFF',
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  warningContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
    marginBottom: 16,
  },
  warningText: {
    color: '#92400E',
    fontSize: 14,
    marginLeft: 8,
    flex: 1,
  },
  recordingStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    marginBottom: 16,
  },
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  ready: {
    backgroundColor: '#22C55E',
  },
  notReady: {
    backgroundColor: '#EF4444',
  },
  recordingActive: {
    backgroundColor: '#EF4444',
  },
  statusText: {
    fontSize: 16,
    fontWeight: '600',
  },
  positionCounter: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: '#E0E7FF',
    borderRadius: 12,
    marginBottom: 24,
  },
  positionText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#3B82F6',
    marginTop: 8,
  },
  positionSubtext: {
    fontSize: 12,
    marginTop: 4,
  },
  actions: {
    marginBottom: 24,
    gap: 12,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    gap: 8,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  startButton: {
    backgroundColor: '#10B981',
  },
  stopButton: {
    backgroundColor: '#EF4444',
  },
  saveButton: {
    backgroundColor: '#3B82F6',
  },
  cancelButton: {
    backgroundColor: '#6B7280',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  instructions: {
    backgroundColor: '#F8FAFC',
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#3B82F6',
  },
  instructionsTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  instructionsText: {
    fontSize: 14,
    lineHeight: 20,
  },
});