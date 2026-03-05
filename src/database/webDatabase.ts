// src/database/webDatabase.ts

class WebDatabase {
  private storage: any = {};
  private storageKey = 'gestion_trajets_db';

  async init(): Promise<void> {
    console.log('🌐 Initialisation WebDatabase');
    this.loadFromLocalStorage();
    this.initializeTables();
  }

  private loadFromLocalStorage() {
    try {
      const saved = localStorage.getItem(this.storageKey);
      if (saved) {
        this.storage = JSON.parse(saved);
        console.log('📦 Données chargées depuis localStorage');
        console.log('📊 Contenu storage:', this.storage);
      }
    } catch (error) {
      console.log('❌ Erreur chargement localStorage');
    }
  }

  private saveToLocalStorage() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.storage));
    } catch (error) {
      console.log('❌ Erreur sauvegarde localStorage');
    }
  }

  private initializeTables() {
    if (!this.storage.users) {
      this.storage.users = [
        { 
          id: 1, 
          firstName: 'Test', 
          lastName: 'User', 
          email: 'test@test.com', 
          password: '123456', 
          createdAt: new Date().toISOString() 
        }
      ];
    }
    if (!this.storage.trips) this.storage.trips = [];
    if (!this.storage.positions) this.storage.positions = [];
    this.saveToLocalStorage();
  }

  async getAll(sql: string, params: any[] = []): Promise<any[]> {
    console.log('🔍 WebDatabase getAll:', sql, params);
    
    try {
      let results: any[] = [];

      // Récupération des trips avec filtre
      if (sql.includes('FROM trips') && sql.includes('WHERE')) {
        if (sql.includes('userId = ?')) {
          const userId = params[0];
          results = this.storage.trips.filter((t: any) => t.userId === userId);
        } else {
          results = [...this.storage.trips];
        }
      }
      // Récupération des positions avec filtre tripId
      else if (sql.includes('FROM positions') && sql.includes('WHERE tripId = ?')) {
        const tripId = this.normalizeId(params[0]);
        console.log('📍 Recherche positions pour tripId:', tripId, 'Type:', typeof tripId);
        console.log('📍 Toutes les positions:', this.storage.positions);
        
        results = this.storage.positions.filter((p: any) => {
          const match = this.normalizeId(p.tripId) === tripId;
          console.log(`📍 Comparaison position: ${p.tripId} (${typeof p.tripId}) === ${tripId} (${typeof tripId}) => ${match}`);
          return match;
        });
        
        console.log('📍 Positions trouvées:', results.length);
      }
      // Récupération des positions sans filtre
      else if (sql.includes('FROM positions')) {
        results = [...this.storage.positions];
      }
      // Récupération des users
      else if (sql.includes('FROM users')) {
        results = [...this.storage.users];
      }
      // Récupération des trips sans filtre
      else if (sql.includes('FROM trips')) {
        results = [...this.storage.trips];
      }

      // Gestion du ORDER BY
      if (sql.includes('ORDER BY timestamp')) {
        results.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
      }

      return results;
    } catch (error) {
      console.error('❌ Erreur getAll web:', error);
      return [];
    }
  }

  async getFirst(sql: string, params: any[] = []): Promise<any> {
    console.log('🔍 WebDatabase getFirst:', sql, params);
    
    try {
      // Recherche d'un trajet par ID
      if (sql.includes('FROM trips') && sql.includes('WHERE id = ?')) {
        const id = this.normalizeId(params[0]);
        console.log('🔍 Recherche trajet ID:', id, 'Type:', typeof id);
        console.log('🔍 Tous les trajets:', this.storage.trips);
        
        const trip = this.storage.trips.find((t: any) => {
          const match = this.normalizeId(t.id) === id;
          console.log(`🔍 Comparaison trajet: ${t.id} (${typeof t.id}) === ${id} (${typeof id}) => ${match}`);
          return match;
        });
        
        console.log('🔍 Trajet trouvé:', trip);
        return trip || null;
      }
      
      // Recherche d'utilisateur par email (sans password)
      if (sql.includes('FROM users') && sql.includes('WHERE email = ?') && !sql.includes('password = ?')) {
        const email = params[0];
        const user = this.storage.users.find((u: any) => u.email === email);
        return user || null;
      }
      
      // Recherche d'utilisateur par email et password
      if (sql.includes('FROM users') && sql.includes('email = ?') && sql.includes('password = ?')) {
        const [email, password] = params;
        const user = this.storage.users.find((u: any) => u.email === email && u.password === password);
        return user || null;
      }

      // Recherche d'utilisateur par ID
      if (sql.includes('FROM users') && sql.includes('WHERE id = ?')) {
        const id = this.normalizeId(params[0]);
        const user = this.storage.users.find((u: any) => this.normalizeId(u.id) === id);
        return user || null;
      }

      // Pour les autres requêtes, utiliser getAll
      const results = await this.getAll(sql, params);
      return results.length > 0 ? results[0] : null;
    } catch (error) {
      console.error('❌ Erreur getFirst web:', error);
      return null;
    }
  }

  async run(sql: string, params: any[] = []): Promise<{ changes: number; lastInsertRowId: number }> {
    console.log('🔍 WebDatabase run:', sql, params);
    
    try {
      // INSERT INTO users - AVEC VÉRIFICATION EMAIL
      if (sql.includes('INSERT INTO users')) {
        const [firstName, lastName, email, password] = params;
        
        // VÉRIFICATION EMAIL EXISTANT
        const emailExists = this.storage.users.some((user: any) => user.email === email);
        if (emailExists) {
          console.log('❌ Email déjà utilisé dans WebDatabase');
          return { changes: 0, lastInsertRowId: 0 };
        }
        
        const newUser = {
          id: Date.now(),
          firstName,
          lastName,
          email,
          password,
          createdAt: new Date().toISOString()
        };
        
        this.storage.users.push(newUser);
        this.saveToLocalStorage();
        console.log('✅ Utilisateur créé dans WebDatabase');
        return { changes: 1, lastInsertRowId: newUser.id };
      }

      // INSERT INTO trips
      if (sql.includes('INSERT INTO trips')) {
        const [userId, name, description] = params;
        const newTrip = {
          id: Date.now(),
          userId: typeof userId === 'string' ? parseInt(userId, 10) : userId,
          name,
          description,
          createdAt: new Date().toISOString()
        };
        this.storage.trips.push(newTrip);
        this.saveToLocalStorage();
        console.log('✅ Trajet créé:', newTrip);
        return { changes: 1, lastInsertRowId: newTrip.id };
      }

      // INSERT INTO positions
      if (sql.includes('INSERT INTO positions')) {
        const [tripId, latitude, longitude] = params;
        const newPosition = {
          id: Date.now(),
          tripId: this.normalizeId(tripId),
          latitude,
          longitude,
          timestamp: new Date().toISOString()
        };
        this.storage.positions.push(newPosition);
        this.saveToLocalStorage();
        console.log('📍 Position enregistrée:', newPosition);
        return { changes: 1, lastInsertRowId: newPosition.id };
      }

      // DELETE FROM trips
      if (sql.includes('DELETE FROM trips')) {
        const tripId = this.normalizeId(params[0]);
        const initialLength = this.storage.trips.length;
        this.storage.trips = this.storage.trips.filter((t: any) => this.normalizeId(t.id) !== tripId);
        this.storage.positions = this.storage.positions.filter((p: any) => this.normalizeId(p.tripId) !== tripId);
        this.saveToLocalStorage();
        return { changes: initialLength - this.storage.trips.length, lastInsertRowId: 0 };
      }

      // UPDATE users password
      if (sql.includes('UPDATE users') && sql.includes('SET password = ?') && sql.includes('WHERE email = ?')) {
        const [newPassword, email] = params;
        console.log('🔐 Mise à jour mot de passe pour:', email);
        
        const userIndex = this.storage.users.findIndex((u: any) => u.email === email);
        
        if (userIndex === -1) {
          console.log('❌ Utilisateur non trouvé pour mise à jour');
          return { changes: 0, lastInsertRowId: 0 };
        }
        
        this.storage.users[userIndex].password = newPassword;
        this.saveToLocalStorage();
        console.log('✅ Mot de passe mis à jour dans WebDatabase');
        return { changes: 1, lastInsertRowId: 0 };
      }

      return { changes: 0, lastInsertRowId: 0 };
    } catch (error) {
      console.error('❌ Erreur run web:', error);
      return { changes: 0, lastInsertRowId: 0 };
    }
  }

  // Méthode utilitaire pour normaliser les IDs (gérer string vs number)
  private normalizeId(id: any): number {
    if (typeof id === 'string') {
      return parseInt(id, 10);
    }
    return id;
  }
}

// Export une instance de la classe
export const webDatabase = new WebDatabase();