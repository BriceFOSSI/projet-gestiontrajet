import { db } from '../config/firebase';
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  serverTimestamp,
  writeBatch,
  increment,
  DocumentData,
  arrayUnion,
  arrayRemove
} from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import NetInfo from '@react-native-community/netinfo';

export type TripType = 'personnel' | 'affaire';

export interface Trip {
  id?: string;
  name: string;
  description?: string;
  type: TripType;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
  positionsCount: number;
  synced?: boolean;
  sharedWith?: string[];
  isShared?: boolean;
  sharedBy?: string;
  canEdit?: boolean;
}

export interface Position {
  id?: string;
  tripId: string;
  latitude: number;
  longitude: number;
  timestamp: Date;
  index?: number;
  synced?: boolean;
}

export interface SharedTrip {
  id?: string;
  tripId: string;
  ownerId: string;
  targetUserId: string;
  targetEmail: string;
  targetName?: string;
  sharedAt: Date;
  synced?: boolean;
  canEdit?: boolean;
}

// ============ STOCKAGE LOCAL UNIFIÉ (AsyncStorage pour toutes les plateformes) ============

class LocalStorageService {
  // ============ TRAJETS ============
  static async saveTrip(trip: Trip): Promise<void> {
    try {
      const trips = await this.getTrips();
      const index = trips.findIndex(t => t.id === trip.id);
      
      if (index >= 0) {
        trips[index] = trip;
      } else {
        trips.push(trip);
      }
      
      await AsyncStorage.setItem('trips', JSON.stringify(trips));
    } catch (error) {
      console.error('❌ Erreur sauvegarde trajet local:', error);
    }
  }

  static async getTrips(): Promise<Trip[]> {
    try {
      const tripsJson = await AsyncStorage.getItem('trips');
      return tripsJson ? JSON.parse(tripsJson) : [];
    } catch (error) {
      console.error('❌ Erreur lecture trajets locaux:', error);
      return [];
    }
  }

  static async getTrip(tripId: string): Promise<Trip | null> {
    const trips = await this.getTrips();
    return trips.find(t => t.id === tripId) || null;
  }

  static async getTripsByUser(userId: string, type?: TripType): Promise<Trip[]> {
    const trips = await this.getTrips();
    return trips.filter(trip => 
      trip.ownerId === userId && 
      (!type || trip.type === type)
    );
  }

  static async deleteTrip(tripId: string): Promise<void> {
    try {
      // Supprimer le trajet
      const trips = await this.getTrips();
      const filteredTrips = trips.filter(t => t.id !== tripId);
      await AsyncStorage.setItem('trips', JSON.stringify(filteredTrips));
      
      // Supprimer les positions associées
      await this.deletePositionsByTrip(tripId);
    } catch (error) {
      console.error('❌ Erreur suppression trajet local:', error);
    }
  }

  // ============ POSITIONS ============
  static async savePositions(positions: Position[]): Promise<void> {
    try {
      const allPositions = await this.getPositions();
      
      positions.forEach(position => {
        const index = allPositions.findIndex(p => p.id === position.id);
        if (index >= 0) {
          allPositions[index] = position;
        } else {
          allPositions.push(position);
        }
      });
      
      await AsyncStorage.setItem('positions', JSON.stringify(allPositions));
    } catch (error) {
      console.error('❌ Erreur sauvegarde positions locales:', error);
    }
  }

  static async getPositions(): Promise<Position[]> {
    try {
      const positionsJson = await AsyncStorage.getItem('positions');
      return positionsJson ? JSON.parse(positionsJson) : [];
    } catch (error) {
      console.error('❌ Erreur lecture positions locales:', error);
      return [];
    }
  }

  static async getPositionsByTrip(tripId: string): Promise<Position[]> {
    const positions = await this.getPositions();
    return positions
      .filter(pos => pos.tripId === tripId)
      .sort((a, b) => (a.index || 0) - (b.index || 0));
  }

  static async deletePositionsByTrip(tripId: string): Promise<void> {
    try {
      const positions = await this.getPositions();
      const filteredPositions = positions.filter(p => p.tripId !== tripId);
      await AsyncStorage.setItem('positions', JSON.stringify(filteredPositions));
    } catch (error) {
      console.error('❌ Erreur suppression positions:', error);
    }
  }

  // ============ PARTAGES ============
  static async saveSharedTrip(sharedTrip: SharedTrip): Promise<void> {
    try {
      const sharedTrips = await this.getSharedTrips();
      const index = sharedTrips.findIndex(st => 
        st.tripId === sharedTrip.tripId && 
        st.targetUserId === sharedTrip.targetUserId
      );
      
      if (index >= 0) {
        sharedTrips[index] = sharedTrip;
      } else {
        sharedTrips.push(sharedTrip);
      }
      
      await AsyncStorage.setItem('shared_trips', JSON.stringify(sharedTrips));
    } catch (error) {
      console.error('❌ Erreur sauvegarde partage local:', error);
    }
  }

  static async getSharedTrips(): Promise<SharedTrip[]> {
    try {
      const sharedTripsJson = await AsyncStorage.getItem('shared_trips');
      return sharedTripsJson ? JSON.parse(sharedTripsJson) : [];
    } catch (error) {
      console.error('❌ Erreur lecture partages locaux:', error);
      return [];
    }
  }

  static async getSharedTripsByUser(userId: string): Promise<SharedTrip[]> {
    const sharedTrips = await this.getSharedTrips();
    return sharedTrips.filter(st => st.targetUserId === userId);
  }

  static async getSharesByTrip(tripId: string): Promise<SharedTrip[]> {
    const sharedTrips = await this.getSharedTrips();
    return sharedTrips.filter(st => st.tripId === tripId);
  }

  static async deleteShare(tripId: string, targetUserId: string): Promise<void> {
    try {
      const sharedTrips = await this.getSharedTrips();
      const filteredTrips = sharedTrips.filter(st => 
        !(st.tripId === tripId && st.targetUserId === targetUserId)
      );
      await AsyncStorage.setItem('shared_trips', JSON.stringify(filteredTrips));
    } catch (error) {
      console.error('❌ Erreur suppression partage local:', error);
    }
  }

  // ============ SYNCHRONISATION ============
  static async getUnsyncedTrips(userId: string): Promise<Trip[]> {
    const trips = await this.getTrips();
    return trips.filter(trip => 
      trip.ownerId === userId && 
      !trip.synced && 
      trip.id?.startsWith('local_')
    );
  }

  static async getUnsyncedPositions(): Promise<Position[]> {
    const positions = await this.getPositions();
    return positions.filter(pos => !pos.synced);
  }

  static async getUnsyncedSharedTrips(): Promise<SharedTrip[]> {
    const sharedTrips = await this.getSharedTrips();
    return sharedTrips.filter(st => !st.synced);
  }
}

// ============ SERVICE PRINCIPAL ============

class TripService {
  // ============ INITIALISATION ============
  static async initLocalDatabase(): Promise<void> {
    console.log('📱 Base de données locale initialisée (AsyncStorage)');
  }

  // ============ UTILITAIRES ============
  static async isOnline(): Promise<boolean> {
    try {
      const netInfo = await NetInfo.fetch();
      return netInfo.isConnected ?? false;
    } catch (error) {
      console.error('❌ Erreur vérification connexion:', error);
      return false;
    }
  }

  private static async getNextLocalId(): Promise<string> {
    return `local_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  // ============ CRÉATION DE TRAJET ============
  static async createTrip(
    userId: string,
    name: string,
    description: string = '',
    type: TripType = 'personnel'
  ): Promise<string> {
    console.log('📝 Création trajet:', { userId, name, type });
    
    const isOnline = await this.isOnline();
    const timestamp = new Date();
    
    if (isOnline) {
      try {
        const tripData = {
          name,
          description,
          type,
          ownerId: userId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          positionsCount: 0,
          sharedWith: []
        };
        
        const docRef = await addDoc(collection(db, 'trips'), tripData);
        console.log('✅ Trajet créé sur Firestore:', docRef.id);
        
        const trip: Trip = {
          id: docRef.id,
          name,
          description,
          type,
          ownerId: userId,
          createdAt: timestamp,
          updatedAt: timestamp,
          positionsCount: 0,
          synced: true
        };
        
        await LocalStorageService.saveTrip(trip);
        return docRef.id;
        
      } catch (error) {
        console.error('❌ Erreur Firestore, création locale:', error);
        return await this.createTripOffline(userId, name, description, type);
      }
    } else {
      return await this.createTripOffline(userId, name, description, type);
    }
  }

  private static async createTripOffline(
    userId: string,
    name: string,
    description: string,
    type: TripType
  ): Promise<string> {
    const tripId = await this.getNextLocalId();
    const timestamp = new Date();
    
    const trip: Trip = {
      id: tripId,
      name,
      description,
      type,
      ownerId: userId,
      createdAt: timestamp,
      updatedAt: timestamp,
      positionsCount: 0,
      synced: false
    };
    
    await LocalStorageService.saveTrip(trip);
    console.log('📱 Trajet créé localement (hors ligne):', tripId);
    return tripId;
  }

  // ============ RÉCUPÉRATION DE TRAJETS ============
  static async getTrips(
    userId: string,
    type?: TripType,
    lastDoc?: DocumentData,
    pageSize: number = 10
  ): Promise<{ trips: Trip[], lastDoc: DocumentData | null }> {
    const isOnline = await this.isOnline();
    
    if (isOnline) {
      try {
        let q = query(
          collection(db, 'trips'),
          where('ownerId', '==', userId),
          orderBy('createdAt', 'desc'),
          limit(pageSize)
        );
        
        if (type) {
          q = query(q, where('type', '==', type));
        }
        
        if (lastDoc) {
          q = query(q, startAfter(lastDoc));
        }
        
        const snapshot = await getDocs(q);
        const trips: Trip[] = [];
        
        snapshot.forEach(docSnap => {
          const data = docSnap.data();
          trips.push({
            id: docSnap.id,
            name: data.name,
            description: data.description,
            type: data.type,
            ownerId: data.ownerId,
            createdAt: data.createdAt?.toDate() || new Date(),
            updatedAt: data.updatedAt?.toDate() || new Date(),
            positionsCount: data.positionsCount || 0,
            synced: true,
            sharedWith: data.sharedWith || []
          });
        });
        
        // Mettre en cache local
        for (const trip of trips) {
          await LocalStorageService.saveTrip(trip);
        }
        
        return {
          trips,
          lastDoc: snapshot.docs[snapshot.docs.length - 1] || null
        };
        
      } catch (error) {
        console.error('❌ Erreur Firestore getTrips:', error);
        // Fallback: lire depuis le cache local
        const trips = await LocalStorageService.getTripsByUser(userId, type);
        return {
          trips: trips.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
          lastDoc: null
        };
      }
    } else {
      // Mode hors ligne
      const trips = await LocalStorageService.getTripsByUser(userId, type);
      return {
        trips: trips.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
        lastDoc: null
      };
    }
  }

  // ============ RÉCUPÉRATION D'UN TRAJET ============
  static async getTrip(tripId: string): Promise<Trip | null> {
    const isOnline = await this.isOnline();
    
    if (isOnline) {
      try {
        const tripDoc = await getDoc(doc(db, 'trips', tripId));
        if (tripDoc.exists()) {
          const data = tripDoc.data();
          const trip: Trip = {
            id: tripDoc.id,
            name: data.name,
            description: data.description,
            type: data.type,
            ownerId: data.ownerId,
            createdAt: data.createdAt?.toDate() || new Date(),
            updatedAt: data.updatedAt?.toDate() || new Date(),
            positionsCount: data.positionsCount || 0,
            synced: true,
            sharedWith: data.sharedWith || []
          };
          
          await LocalStorageService.saveTrip(trip);
          return trip;
        }
      } catch (error) {
        console.error('❌ Erreur Firestore getTrip:', error);
      }
    }
    
    return await LocalStorageService.getTrip(tripId);
  }

  // ============ RÉCUPÉRATION DES POSITIONS ============
  static async getTripPositions(tripId: string): Promise<Position[]> {
    const isOnline = await this.isOnline();
    
    if (isOnline) {
      try {
        const positionsRef = collection(db, 'trips', tripId, 'positions');
        const q = query(positionsRef, orderBy('timestamp', 'asc'));
        const snapshot = await getDocs(q);
        
        const positions: Position[] = [];
        snapshot.forEach(docSnap => {
          const data = docSnap.data();
          positions.push({
            id: docSnap.id,
            tripId,
            latitude: data.latitude,
            longitude: data.longitude,
            timestamp: data.timestamp?.toDate() || new Date(),
            index: data.index,
            synced: true
          });
        });
        
        await LocalStorageService.savePositions(positions);
        return positions;
        
      } catch (error) {
        console.error('❌ Erreur Firestore getPositions:', error);
      }
    }
    
    return await LocalStorageService.getPositionsByTrip(tripId);
  }

  // ============ SUPPRESSION DE TRAJET ============
  static async deleteTrip(tripId: string): Promise<boolean> {
    console.log('🗑️ Suppression trajet:', tripId);
    
    const isOnline = await this.isOnline();
    let firestoreSuccess = false;
    
    if (isOnline) {
      try {
        // Supprimer les positions (sous-collection)
        const positionsRef = collection(db, 'trips', tripId, 'positions');
        const positionsSnapshot = await getDocs(positionsRef);
        
        const batch = writeBatch(db);
        positionsSnapshot.forEach(docSnap => {
          batch.delete(docSnap.ref);
        });
        
        // Supprimer le trajet
        batch.delete(doc(db, 'trips', tripId));
        
        // Supprimer les partages associés
        const sharedTripsQuery = query(
          collection(db, 'shared_trips'),
          where('tripId', '==', tripId)
        );
        const sharedTripsSnapshot = await getDocs(sharedTripsQuery);
        sharedTripsSnapshot.forEach(docSnap => {
          batch.delete(docSnap.ref);
        });
        
        await batch.commit();
        firestoreSuccess = true;
        console.log('✅ Trajet supprimé de Firestore');
        
      } catch (error) {
        console.error('❌ Erreur suppression Firestore:', error);
      }
    }
    
    // Toujours supprimer localement
    try {
      await LocalStorageService.deleteTrip(tripId);
      console.log('✅ Trajet supprimé localement');
      return true;
    } catch (error) {
      console.error('❌ Erreur suppression locale:', error);
      return firestoreSuccess;
    }
  }

  
  static async addPositions(
  tripId: string,
  positions: Array<{latitude: number, longitude: number}>
): Promise<void> {
  console.log('📍 === DÉBUT addPositions ===');
  console.log('Trip ID:', tripId);
  console.log('Nombre de positions:', positions.length);
  console.log('Première position:', positions[0]);
  
  try {
    // 1. Vérifier si on est en ligne
    const isOnline = await this.isOnline();
    console.log('📶 En ligne?', isOnline);
    
    // 2. Vérifier si le trajet existe dans Firestore
    if (isOnline) {
      console.log('🔍 Vérification trajet dans Firestore...');
      const tripDoc = await getDoc(doc(db, 'trips', tripId));
      
      if (tripDoc.exists()) {
        console.log('✅ Trajet trouvé dans Firestore');
        console.log('Données du trajet:', tripDoc.data());
      } else {
        console.error('❌ Trajet NON trouvé dans Firestore! ID:', tripId);
        console.log('Type d\'ID:', typeof tripId);
        console.log('Longueur ID:', tripId.length);
        console.log('ID commence par local_ ?', tripId.startsWith('local_'));
        
        // Vérifier si c'est un trajet local
        if (tripId.startsWith('local_')) {
          console.log('🔄 C\'est un trajet local, synchronisation requise');
          // Vérifier si on a l'utilisateur
          const trip = await LocalStorageService.getTrip(tripId);
          if (trip && trip.ownerId) {
            console.log('Propriétaire du trajet:', trip.ownerId);
            await this.syncLocalData(trip.ownerId);
          }
          return;
        }
      }
    }
    
    // 3. Préparer les positions locales
    const existingPositions = await LocalStorageService.getPositionsByTrip(tripId);
    const startIndex = existingPositions.length;
    const now = new Date();
    
    console.log('📊 Index de départ:', startIndex);
    console.log('Positions existantes:', existingPositions.length);
    
    // Créer les objets Position
    const localPositions: Position[] = positions.map((pos, index) => {
      const globalIndex = startIndex + index;
      return {
        id: `pos_${Date.now()}_${globalIndex}_${Math.random().toString(36).substr(2, 9)}`,
        tripId,
        latitude: pos.latitude,
        longitude: pos.longitude,
        timestamp: now,
        index: globalIndex,
        synced: !isOnline // Si hors ligne, marqué comme non sync
      };
    });
    
    // 4. Sauvegarder localement
    console.log('💾 Sauvegarde locale...');
    await LocalStorageService.savePositions(localPositions);
    
    // Mettre à jour le compteur local
    const trip = await LocalStorageService.getTrip(tripId);
    if (trip) {
      trip.positionsCount = startIndex + positions.length;
      trip.updatedAt = now;
      await LocalStorageService.saveTrip(trip);
      console.log('📈 Compteur positions local:', trip.positionsCount);
    }
    
    // 5. Si en ligne, sauvegarder sur Firestore
    if (isOnline) {
      console.log('☁️ Tentative sauvegarde Firestore...');
      
      try {
        // TEST: Essayer d'ajouter UNE position d'abord
        const testPosition = positions[0];
        console.log('🧪 Test avec 1 position:', testPosition);
        
        // Méthode 1: Utiliser addDoc directement
        const positionsRef = collection(db, 'trips', tripId, 'positions');
        console.log('Référence collection:', positionsRef.path);
        
        const positionRef = await addDoc(positionsRef, {
          latitude: testPosition.latitude,
          longitude: testPosition.longitude,
          tripId: tripId,
          timestamp: serverTimestamp(),
          index: startIndex
        });
        
        console.log('✅ Position ajoutée! ID:', positionRef.id);
        console.log('Chemin complet:', positionRef.path);
        
        // Mettre à jour le compteur
        await updateDoc(doc(db, 'trips', tripId), {
          positionsCount: increment(1),
          updatedAt: serverTimestamp()
        });
        
        console.log('✅ Compteur Firestore mis à jour');
        
        // Marquer la position comme synchronisée
        localPositions[0].synced = true;
        localPositions[0].id = positionRef.id; // Garder l'ID Firestore
        await LocalStorageService.savePositions([localPositions[0]]);
        
      } catch (firestoreError: any) {
        console.error('💥 ERREUR Firestore détaillée:');
        console.error('Message:', firestoreError.message);
        console.error('Code:', firestoreError.code);
        console.error('Nom:', firestoreError.name);
        
        if (firestoreError.code === 'not-found') {
          console.error('La collection ou le document n\'existe pas');
        }
      }
    } else {
      console.log('📴 Mode hors ligne - sauvegarde locale seulement');
    }
    
  } catch (error: any) {
    console.error('💥 ERREUR GÉNÉRALE addPositions:');
    console.error('Message:', error.message);
    console.error('Stack:', error.stack);
  }
  
  console.log('📍 === FIN addPositions ===');
}
  
  // ============ PARTAGE DE TRAJETS (implémentation simplifiée) ============
  static async shareTrip(
    tripId: string,
    ownerId: string,
    targetEmail: string
  ): Promise<{ success: boolean; message: string }> {
    try {
      const isOnline = await this.isOnline();
      
      if (!isOnline) {
        return { 
          success: false, 
          message: 'Impossible de partager en mode hors ligne' 
        };
      }
      
      // Chercher l'utilisateur par email
      const usersQuery = query(
        collection(db, 'users'),
        where('email', '==', targetEmail.toLowerCase().trim())
      );
      
      const userSnapshot = await getDocs(usersQuery);
      
      if (userSnapshot.empty) {
        return { 
          success: false, 
          message: `Aucun utilisateur trouvé avec l'email: ${targetEmail}` 
        };
      }
      
      const targetUserDoc = userSnapshot.docs[0];
      const targetUserId = targetUserDoc.id;
      const targetUserData = targetUserDoc.data();
      
      if (targetUserId === ownerId) {
        return { success: false, message: 'Vous ne pouvez pas partager avec vous-même' };
      }
      
      // Créer le partage
      const sharedTripData = {
        tripId,
        ownerId,
        targetUserId,
        targetEmail: targetUserData.email,
        targetName: `${targetUserData.firstName} ${targetUserData.lastName}`.trim(),
        sharedAt: serverTimestamp(),
        canEdit: false
      };
      
      await addDoc(collection(db, 'shared_trips'), sharedTripData);
      
      // Mettre à jour la liste sharedWith du trajet
      await updateDoc(doc(db, 'trips', tripId), {
        sharedWith: arrayUnion(targetUserId),
        updatedAt: serverTimestamp()
      });
      
      // Sauvegarder localement
      const sharedTrip: SharedTrip = {
        id: `share_${Date.now()}`,
        tripId,
        ownerId,
        targetUserId,
        targetEmail: targetUserData.email,
        targetName: `${targetUserData.firstName} ${targetUserData.lastName}`.trim(),
        sharedAt: new Date(),
        synced: true,
        canEdit: false
      };
      
      await LocalStorageService.saveSharedTrip(sharedTrip);
      
      return { 
        success: true, 
        message: `Trajet partagé avec ${targetUserData.firstName} ${targetUserData.lastName}` 
      };
      
    } catch (error: any) {
      console.error('❌ Erreur partage trajet:', error);
      return { 
        success: false, 
        message: 'Erreur lors du partage du trajet' 
      };
    }
  }

  static async getTripShares(tripId: string): Promise<SharedTrip[]> {
    const isOnline = await this.isOnline();
    
    if (isOnline) {
      try {
        const sharesQuery = query(
          collection(db, 'shared_trips'),
          where('tripId', '==', tripId)
        );
        
        const snapshot = await getDocs(sharesQuery);
        const shares: SharedTrip[] = [];
        
        snapshot.forEach(docSnap => {
          const data = docSnap.data();
          shares.push({
            id: docSnap.id,
            tripId: data.tripId,
            ownerId: data.ownerId,
            targetUserId: data.targetUserId,
            targetEmail: data.targetEmail,
            targetName: data.targetName,
            sharedAt: data.sharedAt?.toDate() || new Date(),
            synced: true,
            canEdit: data.canEdit || false
          });
        });
        
        return shares;
      } catch (error) {
        console.error('❌ Erreur récupération partages Firestore:', error);
      }
    }
    
    return await LocalStorageService.getSharesByTrip(tripId);
  }

  // ============ SYNCHRONISATION ============
  static async syncLocalData(userId: string): Promise<void> {
    const isOnline = await this.isOnline();
    if (!isOnline) {
      console.log('📡 Pas de connexion, synchronisation reportée');
      return;
    }
    
    console.log('🔄 Début synchronisation...');
    
    try {
      // Synchroniser les trajets non synchronisés
      const unsyncedTrips = await LocalStorageService.getUnsyncedTrips(userId);
      for (const trip of unsyncedTrips) {
        if (trip.id?.startsWith('local_')) {
          await this.syncTripToFirestore(trip);
        }
      }
      
      console.log('✅ Synchronisation terminée');
      
    } catch (error) {
      console.error('❌ Erreur synchronisation:', error);
    }
  }

  private static async syncTripToFirestore(trip: Trip): Promise<void> {
    try {
      const tripData = {
        name: trip.name,
        description: trip.description,
        type: trip.type,
        ownerId: trip.ownerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        positionsCount: trip.positionsCount,
        sharedWith: []
      };
      
      const docRef = await addDoc(collection(db, 'trips'), tripData);
      
      // Mettre à jour l'ID local
      const oldId = trip.id!;
      trip.id = docRef.id;
      trip.synced = true;
      
      await LocalStorageService.saveTrip(trip);
      console.log(`✅ Trajet synchronisé: ${oldId} -> ${docRef.id}`);
      
    } catch (error) {
      console.error('❌ Erreur sync trip:', error);
    }
  }

  // ============ TRAJETS AVEC PARTAGES ============
  static async getUserTripsWithShared(
    userId: string, 
    type?: TripType,
    lastDoc?: DocumentData,
    pageSize: number = 10
  ): Promise<{ trips: Trip[], lastDoc: DocumentData | null }> {
    
    // Récupérer les trajets propres
    const ownTripsResult = await this.getTrips(userId, type, lastDoc, pageSize);
    
    // Récupérer les trajets partagés
    const sharedTrips = await LocalStorageService.getSharedTripsByUser(userId);
    const sharedTripIds = sharedTrips.map(st => st.tripId);
    
    // Récupérer les détails des trajets partagés
    const sharedTripsDetails: Trip[] = [];
    
    for (const tripId of sharedTripIds) {
      const trip = await this.getTrip(tripId);
      if (trip && (!type || trip.type === type)) {
        trip.isShared = true;
        trip.sharedBy = sharedTrips.find(st => st.tripId === tripId)?.targetName;
        trip.canEdit = sharedTrips.find(st => st.tripId === tripId)?.canEdit || false;
        sharedTripsDetails.push(trip);
      }
    }
    
    // Combiner et trier par date
    const allTrips = [...ownTripsResult.trips, ...sharedTripsDetails]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    
    return {
      trips: allTrips.slice(0, pageSize),
      lastDoc: ownTripsResult.lastDoc
    };
  }
}

export default TripService;