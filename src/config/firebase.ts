import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// VÉRIFIEZ QUE CETTE CONFIGURATION EST EXACTE
const firebaseConfig = {
  apiKey: "AIzaSyBMmRDOZNKuqYFXF7asFxafEWRqaiSDQtM",
  authDomain: "gestion-trajets-9d6bc.firebaseapp.com",
  projectId: "gestion-trajets-9d6bc",
  storageBucket: "gestion-trajets-9d6bc.firebasestorage.app",
  messagingSenderId: "624294821772",
  appId: "1:624294821772:web:f837808a986fee2caca0a9",
  measurementId: "G-GN2DS40FC6"
};

// Initialisation
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

console.log('🔥 Firebase initialisé avec:', {
  projectId: firebaseConfig.projectId,
  authDomain: firebaseConfig.authDomain
});