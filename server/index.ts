import express from 'express';
import cors from 'cors';
import cron from 'node-cron';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import ViteExpress from 'vite-express';

import { initDB, dbOps, db } from './database.ts';
import { searchPubMed } from './services/pubmed.ts';
import { generateClinicalSummary } from './services/ai.ts';
import { rewriteUrlForProxy } from './services/proxy.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

// Initialize SQLite database
initDB();

// Core Orchestrator Function: Performs the daily medical update
async function runDailyMedicalRadar(daysAgo = 2) {
  console.log(`[${new Date().toISOString()}] Starting Medical Radar scan...`);
  
  try {
    const settings = dbOps.getSettings();
    const apiKey = settings.gemini_api_key || process.env.GEMINI_API_KEY || '';
    const proxyProvider = (settings.proxy_provider || 'SIBDI') as 'SIBDI' | 'BINAS';
    
    // 1. Fetch recent articles from PubMed
    const fetchedArticles = await searchPubMed(daysAgo);
    console.log(`Fetched ${fetchedArticles.length} candidate articles from PubMed.`);
    
    let processedCount = 0;
    
    // 2. Process each article
    for (const article of fetchedArticles) {
      try {
        // Generate AI clinical summary if key is available
        let summaryResult = null;
        if (apiKey) {
          console.log(`Generating AI summary for: ${article.title}`);
          summaryResult = await generateClinicalSummary(
            article.title,
            article.abstract,
            article.journal,
            apiKey
          );
        }
        
        // Rewrite article links for Costa Rican proxy access
        const proxyPdfUrl = rewriteUrlForProxy(article.pdf_url, proxyProvider);
        
        const dbArticle = {
          pubmed_id: article.pubmed_id,
          title: article.title,
          authors: article.authors,
          journal: article.journal,
          pub_date: article.pub_date,
          abstract: article.abstract,
          specialty: article.specialty,
          type: article.type,
          summary_es: summaryResult?.summary_es || null,
          take_home_message: summaryResult?.take_home_message || null,
          pico_structure: summaryResult?.pico_structure ? JSON.stringify(summaryResult.pico_structure) : null,
          pdf_url: article.pdf_url,
          proxy_pdf_url: proxyPdfUrl,
          status: 'new'
        };
        
        // Save to SQLite
        dbOps.insertArticle(dbArticle);
        processedCount++;
      } catch (err) {
        console.error(`Error processing article ${article.pubmed_id}:`, err);
      }
    }
    
    console.log(`Medical Radar scan complete. Processed & saved ${processedCount} articles.`);
    return processedCount;
  } catch (error) {
    console.error('Error during Medical Radar run:', error);
    throw error;
  }
}

// 3. Register Scheduler: Every day at 6:00 AM
// Cron format: minute hour day-of-month month day-of-week
cron.schedule('0 6 * * *', () => {
  console.log('Daily cron triggered at 6:00 AM.');
  runDailyMedicalRadar(2);
});

// --- REST API ENDPOINTS ---

// Get all articles
app.get('/api/articles', (req, res) => {
  try {
    const articles = dbOps.getArticles(50);
    // Parse PICO structures from JSON string back to objects
    const parsedArticles = articles.map((art: any) => ({
      ...art,
      pico_structure: art.pico_structure ? JSON.parse(art.pico_structure) : null
    }));
    res.json(parsedArticles);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Update article status (read, archived)
app.put('/api/articles/:id/status', (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  
  if (!['new', 'read', 'archived'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  
  try {
    dbOps.updateArticleStatus(Number(id), status);
    res.json({ success: true, id, status });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Force manual scan / refresh
app.post('/api/articles/scan', async (req, res) => {
  const days = req.body.days ? Number(req.body.days) : 3;
  
  try {
    const count = await runDailyMedicalRadar(days);
    res.json({ success: true, message: `Scan completed. Processed ${count} articles.` });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get app settings
app.get('/api/settings', (req, res) => {
  try {
    const settings = dbOps.getSettings();
    res.json(settings);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Update app settings
app.put('/api/settings', (req, res) => {
  const newSettings = req.body;
  
  try {
    for (const [key, value] of Object.entries(newSettings)) {
      dbOps.updateSetting(key, String(value));
    }
    
    // After settings update, recalculate proxy URLs for existing articles
    const settings = dbOps.getSettings();
    const proxyProvider = (settings.proxy_provider || 'SIBDI') as 'SIBDI' | 'BINAS';
    const articles = dbOps.getArticles(100);
    
    for (const art of articles as any[]) {
      const updatedProxyUrl = rewriteUrlForProxy(art.pdf_url, proxyProvider);
      db.prepare('UPDATE articles SET proxy_pdf_url = ? WHERE id = ?').run(updatedProxyUrl, art.id);
    }
    
    res.json({ success: true, settings });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Clear DB (helpful for resetting data)
app.post('/api/articles/clear', (req, res) => {
  try {
    dbOps.clearAllArticles();
    res.json({ success: true, message: 'All articles cleared successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Start server
const PORT = process.env.PORT || 3000;
ViteExpress.listen(app, Number(PORT), () => {
  console.log(`MedRadar core server listening on http://localhost:${PORT}`);
  console.log('Running in environment:', process.env.NODE_ENV || 'development');
});
