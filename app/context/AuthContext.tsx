import React, { createContext, useState, useContext, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authService } from '../../src/services/authService';
import { updateDoc, doc } from 'firebase/firestore';
import { db } from '../../src/config/firebase';

// Définir le type pour le thème
export type ThemeType = 'light' | 'dark';

export interface UserData {
  uid: string;
  email: string;
  firstName?: string;
  lastName?: string;
  theme?: ThemeType;
}

interface AuthContextType {
  user: UserData | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, firstName: string, lastName: string) => Promise<void>;
  logout: () => Promise<void>;
  updateTheme: (theme: ThemeType) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserData | null>(null);
  const [isLoading, setIsLoading] = useState(true);


  // Charger l'utilisateur au démarrage
  useEffect(() => {
    const loadTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem('user_theme');
        if (savedTheme && user) {
          const updatedUser = { ...user, theme: savedTheme as ThemeType };
          setUser(updatedUser);
          await AsyncStorage.setItem('currentUser', JSON.stringify(updatedUser));
        }
      } catch (error) {
        console.error('Erreur chargement thème:', error);
      }
    };

    loadTheme();
    const loadStoredUser = async () => {
      try {
        console.log('📦 Chargement de l\'utilisateur stocké...');
        const userJson = await AsyncStorage.getItem('currentUser');

        if (userJson) {
          const storedUser = JSON.parse(userJson);
          console.log('✅ Utilisateur chargé depuis stockage:', storedUser.email);

          // S'assurer que le thème est soit 'light' soit 'dark'
          const validatedUser: UserData = {
            ...storedUser,
            theme: (storedUser.theme === 'dark' ? 'dark' : 'light') as ThemeType
          };

          setUser(validatedUser);
        } else {
          console.log('ℹ️ Aucun utilisateur stocké trouvé');
        }
      } catch (error) {
        console.error('❌ Erreur chargement utilisateur:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadStoredUser();
  }, []);

  const login = async (email: string, password: string) => {
    console.log('🔐 Connexion via AuthContext pour:', email);
    setIsLoading(true);

    try {
      const result = await authService.login(email, password);

      if (result.success && result.user) {
        console.log('✅ Connexion réussie, stockage utilisateur...');

        // Valider le thème
        const userTheme = (result.user as any)?.theme;
        const validatedUser: UserData = {
          ...result.user,

          theme: ((userTheme || 'light') === 'dark' ? 'dark' : 'light') as ThemeType
        };

        // Stocker dans AsyncStorage
        await AsyncStorage.setItem('currentUser', JSON.stringify(validatedUser));

        // Mettre à jour l'état
        setUser(validatedUser);
        console.log('✅ État utilisateur mis à jour:', validatedUser.email);

      } else {
        throw new Error(result.message || 'Erreur de connexion');
      }
    } catch (error: any) {
      console.error('❌ Erreur dans login:', error.message);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (email: string, password: string, firstName: string, lastName: string) => {
    setIsLoading(true);
    try {
      const result = await authService.register(firstName, lastName, email, password);

      if (result.success && result.user) {
        const validatedUser: UserData = {
          ...result.user,
          theme: 'light' as ThemeType
        };

        await AsyncStorage.setItem('currentUser', JSON.stringify(validatedUser));
        setUser(validatedUser);
      } else {
        throw new Error(result.message || 'Erreur d\'inscription');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      const result = await authService.logout();
      if (result.success) {
        setUser(null);
        await AsyncStorage.removeItem('currentUser');
        await AsyncStorage.removeItem('user_theme');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const updateTheme = async (theme: ThemeType) => {
    console.log('🎨 Changement de thème vers:', theme);

    if (user) {
      // Mettre à jour l'état local
      const updatedUser = { ...user, theme };
      setUser(updatedUser);

      try {
        // Stocker dans AsyncStorage
        await AsyncStorage.setItem('currentUser', JSON.stringify(updatedUser));
        await AsyncStorage.setItem('user_theme', theme);

        // Mettre à jour dans Firestore
        await updateDoc(doc(db, 'users', user.uid), { theme });

        console.log('✅ Thème mis à jour dans Firestore');
      } catch (error) {
        console.error('❌ Erreur mise à jour thème Firestore:', error);
      }
    }
  };

  const value = {
    user,
    isLoading,
    login,
    register,
    logout,
    updateTheme,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

// Export par défaut
export default AuthProvider;