import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize SQLite database
// In cloud environments like Railway, allow mounting a persistent disk path
const dbPath = process.env.SQLITE_DB_PATH 
  ? path.resolve(process.env.SQLITE_DB_PATH) 
  : path.resolve(__dirname, '../radar.db');
export const db = new Database(dbPath);

// Enable WAL mode for performance
db.pragma('journal_mode = WAL');

// Initialize database schema
export function initDB() {
  // Create articles table
  db.prepare(`
    CREATE TABLE IF NOT EXISTS articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pubmed_id TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      authors TEXT,
      journal TEXT,
      pub_date TEXT,
      abstract TEXT,
      specialty TEXT,
      type TEXT, -- e.g., 'Guideline', 'Clinical Trial', 'Systematic Review'
      summary_es TEXT, -- AI-generated structured summary in Spanish
      take_home_message TEXT,
      pico_structure TEXT, -- JSON string or text block
      pdf_url TEXT,
      proxy_pdf_url TEXT,
      status TEXT DEFAULT 'new', -- new, read, archived
      date_fetched TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  // Create settings table
  db.prepare(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `).run();

  // Seed default settings
  const seedSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  seedSetting.run('proxy_provider', 'SIBDI'); // SIBDI or BINAS
  seedSetting.run('gemini_api_key', '');
  seedSetting.run('selected_specialties', JSON.stringify(['Internal Medicine', 'Family Medicine', 'General Practice', 'Primary Care', 'Pediatrics']));
  seedSetting.run('max_daily_articles', '15');
  
  console.log('Database initialized successfully at:', dbPath);
}

// Helper DB operations
export const dbOps = {
  getArticles: (limit = 30) => {
    return db.prepare('SELECT * FROM articles ORDER BY date_fetched DESC, id DESC LIMIT ?').all(limit);
  },
  
  getArticlesByStatus: (status: string) => {
    return db.prepare('SELECT * FROM articles WHERE status = ? ORDER BY date_fetched DESC').all(status);
  },

  getArticleById: (id: number) => {
    return db.prepare('SELECT * FROM articles WHERE id = ?').get(id);
  },

  insertArticle: (article: any) => {
    const insert = db.prepare(`
      INSERT INTO articles (
        pubmed_id, title, authors, journal, pub_date, abstract, specialty, type, 
        summary_es, take_home_message, pico_structure, pdf_url, proxy_pdf_url, status
      ) VALUES (
        @pubmed_id, @title, @authors, @journal, @pub_date, @abstract, @specialty, @type, 
        @summary_es, @take_home_message, @pico_structure, @pdf_url, @proxy_pdf_url, 'new'
      )
      ON CONFLICT(pubmed_id) DO UPDATE SET
        summary_es = COALESCE(excluded.summary_es, summary_es),
        take_home_message = COALESCE(excluded.take_home_message, take_home_message),
        pico_structure = COALESCE(excluded.pico_structure, pico_structure),
        pdf_url = COALESCE(excluded.pdf_url, pdf_url),
        proxy_pdf_url = COALESCE(excluded.proxy_pdf_url, proxy_pdf_url)
    `);
    return insert.run(article);
  },

  updateArticleStatus: (id: number, status: string) => {
    return db.prepare('UPDATE articles SET status = ? WHERE id = ?').run(status, id);
  },

  getSettings: () => {
    const rows = db.prepare('SELECT * FROM settings').all() as { key: string; value: string }[];
    const settings: Record<string, string> = {};
    rows.forEach(row => {
      settings[row.key] = row.value;
    });
    return settings;
  },

  updateSetting: (key: string, value: string) => {
    return db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, value);
  },

  clearAllArticles: () => {
    return db.prepare('DELETE FROM articles').run();
  }
};
