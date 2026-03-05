import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  ActivityIndicator,
  Switch,
  Platform
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth, ThemeType } from '../context/AuthContext'; // Importez ThemeType
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../src/config/firebase';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../../src/config/firebase';

export default function Settings() {
  const router = useRouter();
  const { user, logout, updateTheme } = useAuth();
  const [userInfo, setUserInfo] = useState({
    firstName: '',
    lastName: '',
    email: '',
    theme: 'light' as ThemeType
  });
  const [loading, setLoading] = useState(true);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    loadUserInfo();
    loadTheme();
  }, []);

  useEffect(() => {
    if (userInfo.theme === 'dark') {
      setIsDarkMode(true);
    } else {
      setIsDarkMode(false);
    }
  }, [userInfo.theme]);

  const loadUserInfo = async () => {
    if (!user?.uid) return;

    try {
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (userDoc.exists()) {
        const userData = userDoc.data();
        
        // Valider le thème - s'assurer qu'il est soit 'light' soit 'dark'
        const theme = (userData.theme === 'dark' ? 'dark' : 'light') as ThemeType;
        
        setUserInfo({
          firstName: userData.firstName || '',
          lastName: userData.lastName || '',
          email: userData.email || '',
          theme
        });
      }
    } catch (error) {
      console.error('Erreur chargement infos utilisateur:', error);
      Alert.alert('Erreur', 'Impossible de charger les informations utilisateur');
    } finally {
      setLoading(false);
    }
  };

  const loadTheme = async () => {
    try {
      const savedTheme = await AsyncStorage.getItem('user_theme');
      if (savedTheme) {
        setIsDarkMode(savedTheme === 'dark');
      }
    } catch (error) {
      console.error('Erreur chargement thème:', error);
    }
  };

  const handlePasswordReset = async () => {
    if (!user?.email) {
      Alert.alert('Erreur', 'Email non disponible');
      return;
    }

    try {
      await sendPasswordResetEmail(auth, user.email);
      Alert.alert(
        'Email envoyé',
        'Un lien de réinitialisation a été envoyé à votre adresse email.'
      );
      setShowChangePassword(false);
    } catch (error: any) {
      console.error('Erreur réinitialisation:', error);
      Alert.alert('Erreur', 'Impossible d\'envoyer l\'email de réinitialisation');
    }
  };

  const handleThemeToggle = async (value: boolean) => {
    setIsDarkMode(value);
    const newTheme: ThemeType = value ? 'dark' : 'light';
    
    try {
      // Mettre à jour l'interface immédiatement
      setUserInfo(prev => ({ ...prev, theme: newTheme }));
      
      // Appeler la fonction updateTheme du contexte
      await updateTheme(newTheme);
      
      Alert.alert('Succès', `Thème ${value ? 'sombre' : 'clair'} activé`);
    } catch (error) {
      console.error('Erreur changement thème:', error);
      Alert.alert('Erreur', 'Impossible de changer le thème');
      // Revenir à l'état précédent en cas d'erreur
      setIsDarkMode(!value);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      router.replace('/');
    } catch (error) {
      console.error('Erreur déconnexion:', error);
      Alert.alert('Erreur', 'Impossible de se déconnecter');
    }
  };

  if (loading) {
    return (
      <View style={[styles.loadingContainer, isDarkMode && styles.darkLoadingContainer]}>
        <ActivityIndicator size="large" color="#6366F1" />
        <Text style={[styles.loadingText, isDarkMode && styles.darkText]}>Chargement...</Text>
      </View>
    );
  }

  const containerStyle = isDarkMode ? styles.darkContainer : styles.container;
  const cardStyle = isDarkMode ? styles.darkCard : styles.card;
  const textStyle = isDarkMode ? styles.darkText : styles.text;
  const secondaryTextStyle = isDarkMode ? styles.darkSecondaryText : styles.secondaryText;

  return (
    <View style={containerStyle}>
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Carte profil */}
        <View style={[styles.profileCard, cardStyle]}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {userInfo.firstName?.[0]}{userInfo.lastName?.[0]}
            </Text>
          </View>
          <Text style={[styles.profileName, textStyle]}>
            {userInfo.firstName} {userInfo.lastName}
          </Text>
          <Text style={[styles.profileEmail, secondaryTextStyle]}>{userInfo.email}</Text>
        </View>

        {/* Section informations personnelles */}
        <View style={[styles.section, cardStyle]}>
          <Text style={[styles.sectionTitle, textStyle]}>Informations personnelles</Text>

          <View style={styles.infoGrid}>
            <View style={[styles.infoItem, isDarkMode && styles.darkInfoItem]}>
              <Ionicons name="person" size={20} color="#6366F1" />
              <View style={styles.infoContent}>
                <Text style={[styles.infoLabel, secondaryTextStyle]}>Prénom</Text>
                <Text style={[styles.infoValue, textStyle]}>{userInfo.firstName}</Text>
              </View>
            </View>

            <View style={[styles.infoItem, isDarkMode && styles.darkInfoItem]}>
              <Ionicons name="people" size={20} color="#6366F1" />
              <View style={styles.infoContent}>
                <Text style={[styles.infoLabel, secondaryTextStyle]}>Nom</Text>
                <Text style={[styles.infoValue, textStyle]}>{userInfo.lastName}</Text>
              </View>
            </View>

            <View style={[styles.infoItem, isDarkMode && styles.darkInfoItem]}>
              <Ionicons name="mail" size={20} color="#6366F1" />
              <View style={styles.infoContent}>
                <Text style={[styles.infoLabel, secondaryTextStyle]}>Email</Text>
                <Text style={[styles.infoValue, textStyle]}>{userInfo.email}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Section thème */}
        <View style={[styles.section, cardStyle]}>
          <Text style={[styles.sectionTitle, textStyle]}>Apparence</Text>

          <View style={styles.optionButton}>
            <View style={styles.optionLeft}>
              <Ionicons 
                name={isDarkMode ? "moon" : "sunny"} 
                size={22} 
                color={isDarkMode ? "#FBBF24" : "#F59E0B"} 
              />
              <View style={styles.optionTextContainer}>
                <Text style={[styles.optionText, textStyle]}>Mode sombre</Text>
                <Text style={[styles.optionSubtext, secondaryTextStyle]}>
                  {isDarkMode ? 'Activé' : 'Désactivé'}
                </Text>
              </View>
            </View>
            <Switch
              value={isDarkMode}
              onValueChange={handleThemeToggle}
              trackColor={{ false: '#D1D5DB', true: '#6366F1' }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Section sécurité */}
        <View style={[styles.section, cardStyle]}>
          <Text style={[styles.sectionTitle, textStyle]}>Sécurité</Text>

          {!showChangePassword ? (
            <TouchableOpacity
              style={styles.optionButton}
              onPress={() => setShowChangePassword(true)}
            >
              <View style={styles.optionLeft}>
                <Ionicons name="lock-closed" size={22} color="#6366F1" />
                <View style={styles.optionTextContainer}>
                  <Text style={[styles.optionText, textStyle]}>Réinitialiser le mot de passe</Text>
                  <Text style={[styles.optionSubtext, secondaryTextStyle]}>
                    Recevoir un lien par email
                  </Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color={isDarkMode ? "#94A3B8" : "#64748B"} />
            </TouchableOpacity>
          ) : (
            <View style={styles.passwordForm}>
              <Text style={[styles.formTitle, textStyle]}>Réinitialisation du mot de passe</Text>
              <Text style={[styles.formDescription, secondaryTextStyle]}>
                Un lien sécurisé sera envoyé à l'adresse : {userInfo.email}
              </Text>

              <View style={styles.formButtons}>
                <TouchableOpacity
                  style={[styles.formButton, styles.cancelButton, isDarkMode && styles.darkCancelButton]}
                  onPress={() => setShowChangePassword(false)}
                >
                  <Text style={[styles.cancelButtonText, isDarkMode && styles.darkCancelButtonText]}>
                    Annuler
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.formButton, styles.confirmButton]}
                  onPress={handlePasswordReset}
                >
                  <Text style={styles.confirmButtonText}>Envoyer le lien</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* Section compte */}
        <View style={[styles.section, cardStyle]}>
          <Text style={[styles.sectionTitle, textStyle]}>Compte</Text>

          <TouchableOpacity
            style={styles.optionButton}
            onPress={handleLogout}
          >
            <View style={styles.optionLeft}>
              <Ionicons name="log-out" size={22} color="#EF4444" />
              <Text style={[styles.optionText, styles.logoutText]}>Se déconnecter</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={isDarkMode ? "#94A3B8" : "#64748B"} />
          </TouchableOpacity>
        </View>

        {/* Version et informations */}
        <View style={styles.versionSection}>
          <Text style={[styles.versionText, secondaryTextStyle]}>Version 1.0.0</Text>
          <Text style={[styles.versionSubtext, secondaryTextStyle]}>Gestion Trajets - Projet Final</Text>
          <Text style={[styles.techInfo, secondaryTextStyle]}>
            🔥 Firebase Auth • 📡 Firestore • 💾 SQLite
          </Text>
          <Text style={[styles.courseInfo, secondaryTextStyle]}>
            420-713-AH • Applications Web Multiplateformes
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

// Les styles restent exactement les mêmes que dans la version précédente
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  card: {
    backgroundColor: '#FFFFFF',
  },
  text: {
    color: '#1E293B',
  },
  secondaryText: {
    color: '#64748B',
  },
  darkContainer: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  darkCard: {
    backgroundColor: '#1E293B',
  },
  darkText: {
    color: '#F1F5F9',
  },
  darkSecondaryText: {
    color: '#94A3B8',
  },
  darkLoadingContainer: {
    backgroundColor: '#0F172A',
  },
  darkInfoItem: {
    borderBottomColor: '#334155',
  },
  darkCancelButton: {
    backgroundColor: '#334155',
    borderColor: '#475569',
  },
  darkCancelButtonText: {
    color: '#CBD5E1',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  profileCard: {
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#6366F1',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  profileName: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  profileEmail: {
    fontSize: 16,
  },
  section: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  infoGrid: {
    gap: 12,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  infoContent: {
    flex: 1,
    marginLeft: 12,
  },
  infoLabel: {
    fontSize: 14,
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 16,
    fontWeight: '600',
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  optionTextContainer: {
    marginLeft: 12,
    flex: 1,
  },
  optionText: {
    fontSize: 16,
  },
  optionSubtext: {
    fontSize: 12,
    marginTop: 2,
  },
  logoutText: {
    color: '#EF4444',
  },
  passwordForm: {
    marginTop: 8,
  },
  formTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  formDescription: {
    fontSize: 14,
    marginBottom: 16,
    lineHeight: 20,
  },
  formButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  formButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  confirmButton: {
    backgroundColor: '#6366F1',
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#64748B',
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  versionSection: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  versionText: {
    fontSize: 14,
    marginBottom: 4,
  },
  versionSubtext: {
    fontSize: 12,
    marginBottom: 2,
  },
  techInfo: {
    fontSize: 11,
    marginTop: 8,
    marginBottom: 4,
  },
  courseInfo: {
    fontSize: 10,
    fontStyle: 'italic',
  },
});