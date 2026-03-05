// src/database/database.ts
import { Platform } from 'react-native';
import { webDatabase } from './webDatabase';
import { mobileDatabase } from './mobileDatabase';

// Types
export interface User {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  createdAt: string;
}

export interface Trip {
  id: number;
  userId: number;
  name: string;
  description?: string;
  createdAt: string;
}

export interface Position {
  id: number;
  tripId: number;
  latitude: number;
  longitude: number;
  timestamp: string;
}

// Choisir la bonne DB selon la plateforme
let db: any;

export const initDatabase = async (): Promise<void> => {
  try {
    console.log('🗄️ Initialisation DB...');
    
    if (Platform.OS === 'web') {
      console.log('🌐 Mode Web - Utilisation de WebDatabase');
      db = webDatabase;
    } else {
      console.log('📱 Mode Mobile - Utilisation de MobileDatabase');
      db = mobileDatabase;
    }
    
    // Initialiser la base choisie
    await db.init();
    console.log('✅ Base de données prête !');

  } catch (error) {
    console.error('❌ Erreur initialisation DB:', error);
    // Fallback sur webDatabase en cas d'erreur
    db = webDatabase;
    await db.init();
  }
};

// Service de base de données UNIFIÉ
export const databaseService = {
  async getAll(sql: string, params: any[] = []): Promise<any[]> {
    return await db.getAll(sql, params);
  },

  async getFirst(sql: string, params: any[] = []): Promise<any> {
    return await db.getFirst(sql, params);
  },

  async run(sql: string, params: any[] = []): Promise<{ changes: number; lastInsertRowId: number }> {
    return await db.run(sql, params);
  }
};

// Fonctions d'authentification
export const loginUser = async (email: string, password: string): Promise<User | null> => {
  try {
    console.log('🔐 Tentative de connexion:', email);
    
    const user = await databaseService.getFirst(
      'SELECT * FROM users WHERE email = ? AND password = ?',
      [email, password]
    );
    
    console.log('🔐 Résultat connexion:', user ? 'Utilisateur trouvé' : 'Aucun utilisateur');
    return user;
  } catch (error) {
    console.error('❌ Erreur lors de la connexion:', error);
    return null;
  }
};

export const registerUser = async (
  firstName: string, 
  lastName: string, 
  email: string, 
  password: string
): Promise<boolean> => {
  try {
    console.log('📝 Tentative d\'inscription:', email);
    
    // Vérifier si l'email existe déjà
    const existingUser = await databaseService.getFirst(
      'SELECT id FROM users WHERE email = ?',
      [email]
    );
    
    if (existingUser) {
      console.log('❌ Email déjà utilisé');
      return false;
    }
    
    // Créer le nouvel utilisateur
    const result = await databaseService.run(
      'INSERT INTO users (firstName, lastName, email, password) VALUES (?, ?, ?, ?)',
      [firstName, lastName, email, password]
    );
    
    console.log('📝 Résultat inscription:', result.changes > 0 ? 'Succès' : 'Échec');
    return result.changes > 0;
  } catch (error) {
    console.error('❌ Erreur lors de l\'inscription:', error);
    return false;
  }
};

// Exportez aussi les fonctions pour les paramètres
export const getUserInfo = async (email: string): Promise<{
  firstName: string;
  lastName: string;
  email: string;
} | null> => {
  try {
    return await databaseService.getFirst(
      'SELECT firstName, lastName, email FROM users WHERE email = ?',
      [email]
    );
  } catch (error) {
    console.error('❌ Erreur récupération infos utilisateur:', error);
    return null;
  }
};

// src/database/database.ts
export const updateUserPassword = async (email: string, currentPassword: string, newPassword: string): Promise<boolean> => {
  try {
    console.log('🔐 Vérification du mot de passe actuel pour:', email);
    
    // 1. Vérifier que l'ancien mot de passe est correct
    const user = await databaseService.getFirst(
      'SELECT id FROM users WHERE email = ? AND password = ?',
      [email, currentPassword]
    );

    if (!user) {
      console.log('❌ Mot de passe actuel incorrect');
      return false;
    }

    console.log('✅ Mot de passe actuel correct, mise à jour...');

    // 2. Mettre à jour le mot de passe
    const result = await databaseService.run(
      'UPDATE users SET password = ? WHERE email = ?',
      [newPassword, email]
    );

    console.log('📝 Résultat mise à jour:', result);

    if (result.changes > 0) {
      console.log('✅ Mot de passe mis à jour avec succès');
      return true;
    } else {
      console.log('❌ Aucune ligne mise à jour');
      return false;
    }
  } catch (error) {
    console.error('💥 Erreur updateUserPassword:', error);
    return false;
  }
};
export default db;