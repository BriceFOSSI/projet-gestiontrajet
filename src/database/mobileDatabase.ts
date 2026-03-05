// src/database/mobileDatabase.ts
import * as SQLite from 'expo-sqlite';

class MobileDatabase {
  private db: any;

  async init(): Promise<void> {
    console.log('📱 Initialisation MobileDatabase');
    
    this.db = SQLite.openDatabaseSync('gestion_trajets.db');
    
    // Tables
    await this.db.execAsync(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        firstName TEXT NOT NULL,
        lastName TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await this.db.execAsync(`
      CREATE TABLE IF NOT EXISTS trips (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        userId INTEGER NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await this.db.execAsync(`
      CREATE TABLE IF NOT EXISTS positions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tripId INTEGER NOT NULL,
        latitude REAL NOT NULL,
        longitude REAL NOT NULL,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Utilisateur test
    try {
      await this.db.runAsync(
        'INSERT OR IGNORE INTO users (firstName, lastName, email, password) VALUES (?, ?, ?, ?)',
        ['Test', 'User', 'test@test.com', '123456']
      );
      console.log('✅ Utilisateur test créé');
    } catch (error) {
      console.log('ℹ️ Utilisateur test existe déjà');
    }
  }

  async getAll(sql: string, params: any[] = []): Promise<any[]> {
    try {
      return await this.db.getAllAsync(sql, params);
    } catch (error) {
      console.error('❌ Erreur getAll mobile:', error);
      return [];
    }
  }

  async getFirst(sql: string, params: any[] = []): Promise<any> {
    try {
      const results = await this.db.getAllAsync(sql, params);
      return results.length > 0 ? results[0] : null;
    } catch (error) {
      console.error('❌ Erreur getFirst mobile:', error);
      return null;
    }
  }

  async run(sql: string, params: any[] = []): Promise<{ changes: number; lastInsertRowId: number }> {
    try {
      const result = await this.db.runAsync(sql, params);
      return {
        changes: result.changes || 0,
        lastInsertRowId: result.lastInsertRowId || 0
      };
    } catch (error) {
      console.error('❌ Erreur run mobile:', error);
      return { changes: 0, lastInsertRowId: 0 };
    }
  }
}

// Export une instance de la classe
export const mobileDatabase = new MobileDatabase();