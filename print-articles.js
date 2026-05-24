import Database from 'better-sqlite3';

try {
  const db = new Database('radar.db');
  const rows = db.prepare('SELECT id, pubmed_id, title, journal, pdf_url, specialty, type FROM articles LIMIT 10').all();
  console.log(JSON.stringify(rows, null, 2));
} catch (error) {
  console.error('Error reading database:', error);
}
