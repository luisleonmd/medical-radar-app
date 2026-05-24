import axios from 'axios';

interface PubMedArticle {
  pubmed_id: string;
  title: string;
  authors: string;
  journal: string;
  pub_date: string;
  abstract: string;
  specialty: string;
  type: string;
  pdf_url: string;
}

/**
 * Service to fetch articles from PubMed E-utilities
 */
export async function searchPubMed(daysAgo = 2): Promise<PubMedArticle[]> {
  try {
    // 1. Build the search query
    // Focus on high impact general/internal/family medicine and pediatrics journals
    const journals = [
      '"New England Journal of Medicine"[Journal]',
      '"The Lancet"[Journal]',
      '"JAMA"[Journal]',
      '"BMJ"[Journal]',
      '"Annals of Internal Medicine"[Journal]',
      '"Annals of Family Medicine"[Journal]',
      '"American Family Physician"[Journal]',
      '"Pediatrics"[Journal]',
      '"JAMA Pediatrics"[Journal]'
    ].join(' OR ');

    // Focus on clinical trial, guidelines, meta-analysis, systematic reviews
    const pubTypes = [
      '"Practice Guideline"[Publication Type]',
      '"Clinical Trial"[Publication Type]',
      '"Randomized Controlled Trial"[Publication Type]',
      '"Meta-Analysis"[Publication Type]',
      '"Systematic Review"[Publication Type]'
    ].join(' OR ');

    // Calculate dates
    const dateRange = `"${daysAgo}"[Date - Entrez] : "3000"[Date - Entrez]`;
    
    const query = `(${journals}) AND (${pubTypes}) AND (${dateRange})`;
    console.log('PubMed Query:', query);

    const searchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi`;
    const searchResponse = await axios.get(searchUrl, {
      params: {
        db: 'pubmed',
        term: query,
        retmode: 'json',
        retmax: 20 // Cap daily updates at 20 to maintain high quality and manage API load
      }
    });

    const idList: string[] = searchResponse.data?.esearchresult?.idlist || [];
    console.log(`PubMed found ${idList.length} articles matching criteria.`);

    if (idList.length === 0) {
      return [];
    }

    // 2. Fetch metadata using esummary
    const summaryUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi`;
    const summaryResponse = await axios.get(summaryUrl, {
      params: {
        db: 'pubmed',
        id: idList.join(','),
        retmode: 'json'
      }
    });

    const summaries = summaryResponse.data?.result || {};
    const articles: PubMedArticle[] = [];

    // 3. Loop through articles to compile info and fetch abstracts
    for (const pmid of idList) {
      const summary = summaries[pmid];
      if (!summary) continue;

      const title = summary.title || 'No Title Available';
      const journal = summary.source || 'Unknown Journal';
      const pubDate = summary.pubdate || 'Unknown Date';
      
      // Parse authors
      const authorsList = summary.authors || [];
      const authors = authorsList.slice(0, 3).map((a: any) => a.name).join(', ') + 
                      (authorsList.length > 3 ? ' et al.' : '');

      // Parse article publication types to match guidelines, trials etc.
      const epubTypes: string[] = summary.pubtype || [];
      let type = 'Study';
      if (epubTypes.includes('Practice Guideline')) type = 'Guideline';
      else if (epubTypes.includes('Randomized Controlled Trial') || epubTypes.includes('Clinical Trial')) type = 'Clinical Trial';
      else if (epubTypes.includes('Meta-Analysis') || epubTypes.includes('Systematic Review')) type = 'Review';

      // Deduce specialty based on journal
      let specialty = 'General Medicine';
      if (journal.toLowerCase().includes('pediatric')) {
        specialty = 'Pediatrics';
      } else if (journal.toLowerCase().includes('family') || journal.toLowerCase().includes('physician')) {
        specialty = 'Family Medicine';
      } else if (journal.toLowerCase().includes('internal') || journal.toLowerCase().includes('england') || journal.toLowerCase().includes('lancet') || journal.toLowerCase().includes('jama') || journal.toLowerCase().includes('bmj')) {
        specialty = 'Internal Medicine';
      }

      // Fetch abstract using efetch with retmode=text&rettype=abstract (highly reliable plain text download)
      let abstract = 'No abstract available.';
      try {
        const fetchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi`;
        const fetchResponse = await axios.get(fetchUrl, {
          params: {
            db: 'pubmed',
            id: pmid,
            retmode: 'text',
            rettype: 'abstract'
          },
          timeout: 4000 // 4 seconds timeout per abstract
        });
        
        if (fetchResponse.data && typeof fetchResponse.data === 'string') {
          // Clean up the response from headers/extraneous lines if any
          abstract = fetchResponse.data.trim();
        }
      } catch (err) {
        console.error(`Failed to fetch abstract for PMID ${pmid}:`, err);
      }

      // Build DOI / PDF Link
      let doi = '';
      const articleIds = summary.articleids || [];
      const doiObj = articleIds.find((id: any) => id.idtype === 'doi');
      if (doiObj) {
        doi = doiObj.value;
      }
      
      const pdfUrl = doi ? `https://doi.org/${doi}` : `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;

      articles.push({
        pubmed_id: pmid,
        title,
        authors,
        journal,
        pub_date: pubDate,
        abstract,
        specialty,
        type,
        pdf_url: pdfUrl
      });
    }

    return articles;
  } catch (error) {
    console.error('Error fetching articles from PubMed:', error);
    return [];
  }
}
