import { auth, db } from '../config/firebase';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';

export const authService = {
  // Connexion - FIREBASE UNIQUEMENT
// Dans la fonction register, assurez-vous que l'email n'est pas null
async register(firstName: string, lastName: string, email: string, password: string) {
  try {
    console.log('🚀 Inscription avec Firebase Auth...');
    
    // 1. Créer le compte dans Firebase Auth
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    console.log('✅ Compte créé dans Firebase Auth:', user.uid);
    
    // S'assurer que l'email n'est pas null
    const userEmail = user.email;
    if (!userEmail) {
      throw new Error('Email non disponible après création du compte');
    }
    
    // 2. Créer le profil dans Firestore
    const userData = {
      uid: user.uid,
      firstName,
      lastName,
      email: userEmail, // Garanti non null
      createdAt: new Date().toISOString(),
      theme: 'light'
    };
    
    await setDoc(doc(db, 'users', user.uid), userData);
    
    return { 
      success: true, 
      user: userData 
    };
    
  } catch (error: any) {
    console.error('❌ Erreur Firebase register:', error.code);
    
    let message = 'Erreur lors de l\'inscription';
    if (error.code === 'auth/email-already-in-use') {
      message = 'Email déjà utilisé';
    } else if (error.code === 'auth/weak-password') {
      message = 'Le mot de passe doit faire au moins 6 caractères';
    } else if (error.code === 'auth/invalid-email') {
      message = 'Email invalide';
    } else if (error.message === 'Email non disponible après création du compte') {
      message = 'Erreur technique avec l\'email';
    }
    
    return { success: false, message };
  }
},

// Dans la fonction login, assurez-vous aussi
async login(email: string, password: string) {
  try {
    console.log('🔐 Connexion avec Firebase Auth...');
    
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    console.log('✅ Authentifié avec Firebase:', user.uid);
    
    // S'assurer que l'email n'est pas null
    const userEmail = user.email;
    if (!userEmail) {
      throw new Error('Email non disponible');
    }
    
    // Récupérer le profil depuis Firestore
    const userDoc = await getDoc(doc(db, 'users', user.uid));
    
    if (!userDoc.exists()) {
      console.log('⚠️ Aucun profil Firestore trouvé, création...');
      
      // Créer un profil par défaut avec email garanti
      const defaultProfile = {
        uid: user.uid,
        firstName: 'Utilisateur',
        lastName: '',
        email: userEmail, // Garanti non null
        theme: 'light',
        createdAt: new Date().toISOString()
      };
      
      await setDoc(doc(db, 'users', user.uid), defaultProfile);
      
      return { 
        success: true, 
        user: defaultProfile 
      };
    }
    
    const userData = userDoc.data();
    
    // S'assurer que l'email dans Firestore n'est pas null
    const firestoreEmail = userData.email || userEmail;
    
    return { 
      success: true, 
      user: { 
        ...userData, 
        uid: user.uid, 
        email: firestoreEmail // Garanti non null
      } 
    };
    
  } catch (error: any) {
    console.error('❌ Erreur Firebase login:', error.code);
    
    let message = 'Email ou mot de passe incorrect';
    switch (error.code) {
      case 'auth/invalid-credential':
      case 'auth/user-not-found':
        message = 'Aucun compte avec cet email';
        break;
      case 'auth/wrong-password':
        message = 'Mot de passe incorrect';
        break;
      case 'auth/invalid-email':
        message = 'Email invalide';
        break;
      case 'auth/network-request-failed':
        message = 'Problème de connexion réseau';
        break;
      case 'auth/too-many-requests':
        message = 'Trop de tentatives. Réessayez plus tard';
        break;
    }
    
    return { success: false, message };
  }
},
  // Mot de passe oublié - FIREBASE UNIQUEMENT
  async resetPassword(email: string) {
    try {
      await sendPasswordResetEmail(auth, email);
      return { success: true, message: 'Email de réinitialisation envoyé' };
    } catch (error: any) {
      let message = 'Erreur lors de l\'envoi de l\'email';
      if (error.code === 'auth/user-not-found') {
        message = 'Aucun compte avec cet email';
      }
      return { success: false, message };
    }
  },

  // Déconnexion - FIREBASE UNIQUEMENT
  async logout() {
    try {
      await signOut(auth);
      return { success: true };
    } catch (error) {
      return { success: false, message: 'Erreur de déconnexion' };
    }
  },

  // Vérifier si un utilisateur est déjà connecté
  getCurrentUser() {
    return auth.currentUser;
  }
};