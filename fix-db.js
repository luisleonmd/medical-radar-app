import Database from 'better-sqlite3';

try {
  const db = new Database('radar.db');
  
  // Update all SIBDI URLs in the database to include the correct port 2443
  const result = db.prepare(`
    UPDATE articles 
    SET proxy_pdf_url = replace(proxy_pdf_url, 'ezproxy.sibdi.ucr.ac.cr/login', 'ezproxy.sibdi.ucr.ac.cr:2443/login')
    WHERE proxy_pdf_url LIKE '%ezproxy.sibdi.ucr.ac.cr/login%'
  `).run();
  
  console.log(`Successfully updated ${result.changes} existing articles in the database with port 2443.`);
} catch (error) {
  console.error('Error updating database:', error);
}
