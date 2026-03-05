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
  Timestamp,
  writeBatch,
  DocumentData,
  QueryDocumentSnapshot
} from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import * as SQLite from 'expo-sqlite';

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
  sharedAt: Date;
  synced?: boolean;
}

// Ouvrir la base de données SQLite
const openDatabase = () => {
  if (Platform.OS === 'web') {
    return {
      transaction: (callback: (tx: any) => void) => {
        callback({
          executeSql: () => {}
        });
      }
    };
  }
  return SQLite.openDatabase('gestiontrajets.db');
};

const dbLocal = openDatabase();

class FirestoreService {
  // Vérifier la connexion internet
  static async isOnline(): Promise<boolean> {
    try {
      const netInfo = await NetInfo.fetch();
      return netInfo.isConnected ?? false;
    } catch (error) {
      console.error('Erreur vérification connexion:', error);
      return false;
    }
  }

  // CRÉER UN TRAJET
  static async createTrip(
    userId: string, 
    tripData: Omit<Trip, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'positionsCount' | 'synced'>
  ): Promise<string> {
    const isOnline = await this.isOnline();
    const timestamp = new Date();
    
    if (isOnline) {
      // Mode en ligne : sauvegarder d'abord sur Firestore
      try {
        console.log('🌐 Création trajet en ligne...');
        
        const trip = {
          ...tripData,
          ownerId: userId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          positionsCount: 0
        };
        
        const docRef = await addDoc(collection(db, 'trips'), trip);
        console.log('✅ Trajet créé sur Firestore:', docRef.id);
        
        // Sauvegarder en local avec le même ID
        const localTrip: Trip = {
          ...tripData,
          id: docRef.id,
          ownerId: userId,
          createdAt: timestamp,
          updatedAt: timestamp,
          positionsCount: 0,
          synced: true
        };
        
        await this.saveTripToLocal(localTrip);
        
        return docRef.id;
      } catch (error) {
        console.error('❌ Erreur création Firestore:', error);
        // Fallback : créer localement
        return await this.createTripOffline(userId, tripData);
      }
    } else {
      // Mode hors ligne : créer localement
      console.log('📱 Création trajet hors ligne...');
      return await this.createTripOffline(userId, tripData);
    }
  }

  // Créer un trajet hors ligne
  private static async createTripOffline(
    userId: string, 
    tripData: Omit<Trip, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'positionsCount' | 'synced'>
  ): Promise<string> {
    const timestamp = new Date();
    const tripId = `local_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const trip: Trip = {
      ...tripData,
      id: tripId,
      ownerId: userId,
      createdAt: timestamp,
      updatedAt: timestamp,
      positionsCount: 0,
      synced: false
    };
    
    await this.saveTripToLocal(trip);
    console.log('✅ Trajet créé localement:', tripId);
    
    return tripId;
  }

  // RÉCUPÉRER LES TRAJETS AVEC PAGINATION
  static async getTrips(
    userId: string,
    type?: TripType,
    lastDoc?: QueryDocumentSnapshot<DocumentData>,
    limitCount: number = 10
  ): Promise<{ trips: Trip[], lastDoc: QueryDocumentSnapshot<DocumentData> | null }> {
    const isOnline = await this.isOnline();
    
    if (isOnline) {
      // Récupérer depuis Firestore avec pagination
      try {
        console.log(`🌐 Chargement trajets depuis Firestore (type: ${type || 'tous'})`);
        
        let q = query(
          collection(db, 'trips'),
          where('ownerId', '==', userId),
          orderBy('createdAt', 'desc'),
          limit(limitCount)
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
            synced: true
          });
        });
        
        // Mettre à jour le cache local
        for (const trip of trips) {
          await this.saveTripToLocal(trip);
        }
        
        console.log(`✅ ${trips.length} trajets chargés depuis Firestore`);
        
        return {
          trips,
          lastDoc: snapshot.docs[snapshot.docs.length - 1] || null
        };
      } catch (error) {
        console.error('❌ Erreur chargement Firestore:', error);
        // Fallback : charger depuis le cache local
        const trips = await this.getTripsFromLocal(userId, type);
        return { trips, lastDoc: null };
      }
    } else {
      // Mode hors ligne : charger depuis le cache local
      console.log('📱 Chargement trajets depuis cache local');
      const trips = await this.getTripsFromLocal(userId, type);
      return { trips, lastDoc: null };
    }
  }

  // AJOUTER DES POSITIONS GPS
  static async addPositions(tripId: string, positions: Array<{latitude: number, longitude: number}>): Promise<void> {
    const isOnline = await this.isOnline();
    
    if (isOnline) {
      try {
        console.log(`🌐 Ajout de ${positions.length} positions sur Firestore`);
        
        const batch = writeBatch(db);
        const positionsRef = collection(db, 'trips', tripId, 'positions');
        
        positions.forEach((pos, index) => {
          const positionRef = doc(positionsRef);
          batch.set(positionRef, {
            ...pos,
            tripId,
            timestamp: serverTimestamp(),
            index
          });
        });
        
        // Mettre à jour le compteur de positions
        const tripRef = doc(db, 'trips', tripId);
        batch.update(tripRef, {
          updatedAt: serverTimestamp(),
          positionsCount: positions.length
        });
        
        await batch.commit();
        
        // Mettre à jour localement
        const trip = await this.getTripFromLocal(tripId);
        if (trip) {
          trip.positionsCount += positions.length;
          trip.updatedAt = new Date();
          await this.saveTripToLocal(trip);
        }
        
        console.log('✅ Positions ajoutées avec succès');
      } catch (error) {
        console.error('❌ Erreur ajout positions Firestore:', error);
      }
    }
    
    // Toujours sauvegarder localement
    await this.savePositionsToLocal(tripId, positions);
  }

  // SUPPRIMER UN TRAJET
  static async deleteTrip(tripId: string): Promise<void> {
    const isOnline = await this.isOnline();
    
    if (isOnline) {
      try {
        console.log(`🌐 Suppression trajet ${tripId} de Firestore`);
        
        // Supprimer les positions (sous-collection)
        const positionsRef = collection(db, 'trips', tripId, 'positions');
        const positionsSnapshot = await getDocs(positionsRef);
        
        const batch = writeBatch(db);
        positionsSnapshot.forEach(doc => {
          batch.delete(doc.ref);
        });
        
        // Supprimer le trajet
        const tripRef = doc(db, 'trips', tripId);
        batch.delete(tripRef);
        
        await batch.commit();
        console.log('✅ Trajet supprimé de Firestore');
      } catch (error) {
        console.error('❌ Erreur suppression Firestore:', error);
      }
    }
    
    // Toujours supprimer localement
    await this.deleteTripFromLocal(tripId);
  }

  // SYNCHRONISER LES DONNÉES LOCALES
  static async syncLocalData(userId: string): Promise<void> {
    const isOnline = await this.isOnline();
    if (!isOnline) {
      console.log('📱 Pas de connexion, pas de synchronisation');
      return;
    }
    
    console.log('🔄 Synchronisation des données locales...');
    
    try {
      // Synchroniser les trajets non synchronisés
      const unsyncedTrips = await this.getUnsyncedTripsFromLocal(userId);
      
      for (const trip of unsyncedTrips) {
        if (trip.id?.startsWith('local_')) {
          try {
            console.log(`🔄 Synchronisation trajet local: ${trip.id}`);
            
            const tripData = {
              name: trip.name,
              description: trip.description,
              type: trip.type,
              ownerId: trip.ownerId,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
              positionsCount: trip.positionsCount
            };
            
            const docRef = await addDoc(collection(db, 'trips'), tripData);
            
            // Mettre à jour l'ID local
            await this.updateLocalTripId(trip.id, docRef.id);
            
            // Marquer comme synchronisé
            await this.markTripAsSynced(docRef.id);
            
            console.log(`✅ Trajet synchronisé: ${trip.id} → ${docRef.id}`);
          } catch (error) {
            console.error(`❌ Erreur synchronisation trajet ${trip.id}:`, error);
          }
        }
      }
      
      console.log('✅ Synchronisation terminée');
    } catch (error) {
      console.error('❌ Erreur synchronisation:', error);
    }
  }

  // ============================================
  // MÉTHODES DE GESTION LOCALE (SQLite/AsyncStorage)
  // ============================================

  private static async saveTripToLocal(trip: Trip): Promise<void> {
    if (Platform.OS === 'web') {
      // Web : utiliser AsyncStorage
      try {
        const tripsKey = `trips_${trip.ownerId}`;
        const tripsJson = await AsyncStorage.getItem(tripsKey);
        let trips: Trip[] = tripsJson ? JSON.parse(tripsJson) : [];
        
        const index = trips.findIndex(t => t.id === trip.id);
        if (index >= 0) {
          trips[index] = trip;
        } else {
          trips.push(trip);
        }
        
        await AsyncStorage.setItem(tripsKey, JSON.stringify(trips));
      } catch (error) {
        console.error('Erreur sauvegarde trajet local:', error);
      }
    } else {
      // Mobile : utiliser SQLite
      return new Promise((resolve, reject) => {
        dbLocal.transaction(tx => {
          tx.executeSql(
            `CREATE TABLE IF NOT EXISTS trips (
              id TEXT PRIMARY KEY,
              name TEXT NOT NULL,
              description TEXT,
              type TEXT NOT NULL,
              ownerId TEXT NOT NULL,
              createdAt TEXT NOT NULL,
              updatedAt TEXT NOT NULL,
              positionsCount INTEGER DEFAULT 0,
              synced INTEGER DEFAULT 1
            )`
          );
          
          tx.executeSql(
            `INSERT OR REPLACE INTO trips 
             (id, name, description, type, ownerId, createdAt, updatedAt, positionsCount, synced)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              trip.id,
              trip.name,
              trip.description || '',
              trip.type,
              trip.ownerId,
              trip.createdAt.toISOString(),
              trip.updatedAt.toISOString(),
              trip.positionsCount,
              trip.synced ? 1 : 0
            ],
            () => resolve(),
            (_, error) => {
              console.error('Erreur SQLite saveTrip:', error);
              reject(error);
              return false;
            }
          );
        });
      });
    }
  }

  private static async getTripsFromLocal(userId: string, type?: TripType): Promise<Trip[]> {
    if (Platform.OS === 'web') {
      // Web : AsyncStorage
      try {
        const tripsKey = `trips_${userId}`;
        const tripsJson = await AsyncStorage.getItem(tripsKey);
        let trips: Trip[] = tripsJson ? JSON.parse(tripsJson) : [];
        
        // Filtrer par type si spécifié
        if (type) {
          trips = trips.filter(trip => trip.type === type);
        }
        
        // Trier par date (plus récent en premier)
        trips.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        
        return trips;
      } catch (error) {
        console.error('Erreur récupération trajets locaux:', error);
        return [];
      }
    } else {
      // Mobile : SQLite
      return new Promise((resolve) => {
        dbLocal.transaction(tx => {
          let sql = 'SELECT * FROM trips WHERE ownerId = ?';
          const params: any[] = [userId];
          
          if (type) {
            sql += ' AND type = ?';
            params.push(type);
          }
          
          sql += ' ORDER BY createdAt DESC';
          
          tx.executeSql(
            sql,
            params,
            (_, { rows }) => {
              const trips: Trip[] = [];
              for (let i = 0; i < rows.length; i++) {
                const item = rows.item(i);
                trips.push({
                  id: item.id,
                  name: item.name,
                  description: item.description,
                  type: item.type,
                  ownerId: item.ownerId,
                  createdAt: new Date(item.createdAt),
                  updatedAt: new Date(item.updatedAt),
                  positionsCount: item.positionsCount,
                  synced: !!item.synced
                });
              }
              resolve(trips);
            },
            (_, error) => {
              console.error('Erreur SQLite getTrips:', error);
              resolve([]);
              return false;
            }
          );
        });
      });
    }
  }

  private static async getTripFromLocal(tripId: string): Promise<Trip | null> {
    if (Platform.OS === 'web') {
      // Implémentation web simplifiée
      return null;
    } else {
      return new Promise((resolve) => {
        dbLocal.transaction(tx => {
          tx.executeSql(
            'SELECT * FROM trips WHERE id = ?',
            [tripId],
            (_, { rows }) => {
              if (rows.length > 0) {
                const item = rows.item(0);
                const trip: Trip = {
                  id: item.id,
                  name: item.name,
                  description: item.description,
                  type: item.type,
                  ownerId: item.ownerId,
                  createdAt: new Date(item.createdAt),
                  updatedAt: new Date(item.updatedAt),
                  positionsCount: item.positionsCount,
                  synced: !!item.synced
                };
                resolve(trip);
              } else {
                resolve(null);
              }
            },
            (_, error) => {
              console.error('Erreur SQLite getTrip:', error);
              resolve(null);
              return false;
            }
          );
        });
      });
    }
  }

  private static async deleteTripFromLocal(tripId: string): Promise<void> {
    if (Platform.OS === 'web') {
      // Implémentation web simplifiée
      return;
    } else {
      return new Promise((resolve, reject) => {
        dbLocal.transaction(tx => {
          tx.executeSql(
            'DELETE FROM trips WHERE id = ?',
            [tripId],
            () => resolve(),
            (_, error) => {
              console.error('Erreur SQLite deleteTrip:', error);
              reject(error);
              return false;
            }
          );
        });
      });
    }
  }

  private static async savePositionsToLocal(tripId: string, positions: Array<{latitude: number, longitude: number}>): Promise<void> {
    // Pour simplifier, on met à jour juste le compteur
    const trip = await this.getTripFromLocal(tripId);
    if (trip) {
      trip.positionsCount += positions.length;
      trip.updatedAt = new Date();
      await this.saveTripToLocal(trip);
    }
  }

  private static async getUnsyncedTripsFromLocal(userId: string): Promise<Trip[]> {
    const trips = await this.getTripsFromLocal(userId);
    return trips.filter(trip => !trip.synced);
  }

  private static async updateLocalTripId(oldId: string, newId: string): Promise<void> {
    if (Platform.OS === 'web') {
      return;
    } else {
      return new Promise((resolve, reject) => {
        dbLocal.transaction(tx => {
          tx.executeSql(
            'UPDATE trips SET id = ?, synced = 1 WHERE id = ?',
            [newId, oldId],
            () => resolve(),
            (_, error) => {
              console.error('Erreur SQLite updateTripId:', error);
              reject(error);
              return false;
            }
          );
        });
      });
    }
  }

  private static async markTripAsSynced(tripId: string): Promise<void> {
    if (Platform.OS === 'web') {
      return;
    } else {
      return new Promise((resolve, reject) => {
        dbLocal.transaction(tx => {
          tx.executeSql(
            'UPDATE trips SET synced = 1 WHERE id = ?',
            [tripId],
            () => resolve(),
            (_, error) => {
              console.error('Erreur SQLite markAsSynced:', error);
              reject(error);
              return false;
            }
          );
        });
      });
    }
  }
}

export default FirestoreService;