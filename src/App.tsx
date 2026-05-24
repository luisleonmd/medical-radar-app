import { useState, useEffect } from 'react';
import { 
  Activity, 
  Settings as SettingsIcon, 
  RefreshCw, 
  BookOpen, 
  ExternalLink, 
  Clipboard, 
  Check, 
  Trash2, 
  Calendar, 
  Award,
  Layers,
  FileText,
  Info,
  Shield,
  Briefcase
} from 'lucide-react';

interface Article {
  id: number;
  pubmed_id: string;
  title: string;
  authors: string;
  journal: string;
  pub_date: string;
  abstract: string;
  specialty: string;
  type: string;
  summary_es: string | null;
  take_home_message: string | null;
  pico_structure: {
    population: string;
    intervention: string;
    comparator: string;
    outcome: string;
  } | null;
  evidence_level: string | null;
  limitations: string | null;
  pdf_url: string;
  proxy_pdf_url: string;
  status: 'new' | 'read' | 'archived';
  date_fetched: string;
}

interface Settings {
  proxy_provider: 'SIBDI' | 'BINAS';
  gemini_api_key: string;
  selected_specialties: string;
  max_daily_articles: string;
}

export default function App() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [settings, setSettings] = useState<Settings>({
    proxy_provider: 'SIBDI',
    gemini_api_key: '',
    selected_specialties: '[]',
    max_daily_articles: '15'
  });
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('All');
  const [expandedArticle, setExpandedArticle] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [settingsForm, setSettingsForm] = useState<Settings>({
    proxy_provider: 'SIBDI',
    gemini_api_key: '',
    selected_specialties: '[]',
    max_daily_articles: '15'
  });
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [scanDays, setScanDays] = useState(2);

  // Fetch articles and settings on mount
  useEffect(() => {
    fetchArticles();
    fetchSettings();
  }, []);

  const fetchArticles = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/articles');
      const data = await response.json();
      if (Array.isArray(data)) {
        setArticles(data);
      } else {
        console.error('API did not return an array:', data);
        setArticles([]);
      }
    } catch (error) {
      console.error('Error fetching articles:', error);
      setArticles([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchSettings = async () => {
    try {
      const response = await fetch('/api/settings');
      const data = await response.json();
      setSettings(data);
      setSettingsForm(data);
      setApiKeyInput(data.gemini_api_key || '');
    } catch (error) {
      console.error('Error fetching settings:', error);
    }
  };

  const handleStatusUpdate = async (id: number, status: 'read' | 'archived') => {
    try {
      const response = await fetch(`/api/articles/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      if (response.ok) {
        setArticles(articles.map(art => art.id === id ? { ...art, status } : art));
      }
    } catch (error) {
      console.error('Error updating status:', error);
    }
  };

  const handleManualScan = async () => {
    setScanning(true);
    try {
      const response = await fetch('/api/articles/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ days: scanDays })
      });
      const data = await response.json();
      if (data.success) {
        alert(data.message);
        fetchArticles();
      }
    } catch (error) {
      console.error('Error scanning articles:', error);
      alert('Error al escanear los artículos de PubMed.');
    } finally {
      setScanning(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updatedSettings = {
        ...settingsForm,
        gemini_api_key: apiKeyInput
      };
      
      const response = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedSettings)
      });
      const data = await response.json();
      if (data.success) {
        setSettings(data.settings);
        setShowSettings(false);
        fetchArticles(); // Reload articles to apply updated proxy links
        alert('Configuración guardada y enlaces de proxy actualizados.');
      }
    } catch (error) {
      console.error('Error saving settings:', error);
      alert('Error al guardar la configuración.');
    }
  };

  const handleClearAll = async () => {
    if (!confirm('¿Estás seguro de que deseas limpiar todo el historial de radar? Se eliminarán todos los artículos guardados.')) {
      return;
    }
    try {
      const response = await fetch('/api/articles/clear', { method: 'POST' });
      if (response.ok) {
        setArticles([]);
        alert('Base de datos restablecida.');
      }
    } catch (error) {
      console.error('Error clearing articles:', error);
    }
  };

  const copyToNotebookLMFormat = (art: Article) => {
    if (!art.summary_es) return;

    const formattedText = `
========================================
MEDRADAR CLINICAL ANALYSIS: ${art.title}
Revista: ${art.journal} | Publicado: ${art.pub_date}
Link Oficial: ${art.pdf_url}
========================================

1. RESUMEN CLÍNICO (ESPAÑOL):
${art.summary_es}

2. MENSAJE PARA LA PRÁCTICA CLÍNICA (TAKE-HOME MESSAGE):
${art.take_home_message}

3. ESTRUCTURA PICO:
   - Población (P): ${art.pico_structure?.population || 'N/A'}
   - Intervención (I): ${art.pico_structure?.intervention || 'N/A'}
   - Comparador (C): ${art.pico_structure?.comparator || 'N/A'}
   - Resultados/Outcome (O): ${art.pico_structure?.outcome || 'N/A'}

4. NIVEL DE EVIDENCIA (GRADE):
${art.evidence_level || 'N/A'}

5. SESGOS Y LIMITACIONES:
${art.limitations || 'N/A'}
    `.trim();

    navigator.clipboard.writeText(formattedText);
    setCopiedId(art.id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  // Specialties categories
  const specialties = ['All', 'Internal Medicine', 'Family Medicine', 'General Medicine', 'Pediatrics'];

  // Filtered articles
  const filteredArticles = articles.filter(art => {
    if (activeTab === 'All') return true;
    if (activeTab === 'General Medicine') {
      return art.specialty === 'General Medicine' || art.specialty === 'General Practice' || art.specialty === 'Primary Care';
    }
    return art.specialty === activeTab;
  });

  // Calculate metrics
  const activeArticles = articles.filter(a => a.status === 'new').length;
  const readArticles = articles.filter(a => a.status === 'read').length;
  const pendingSummaryCount = articles.filter(a => !a.summary_es).length;

  const getBadgeTypeClass = (type: string) => {
    switch (type) {
      case 'Guideline': return 'badge-amber';
      case 'Clinical Trial': return 'badge-indigo';
      case 'Review': return 'badge-emerald';
      default: return 'badge-teal';
    }
  };

  return (
    <div className="app-container">
      {/* Dynamic Glass Header */}
      <header className="header glass-panel" style={{ padding: '16px 24px', borderRadius: '16px', marginBottom: '32px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            background: 'linear-gradient(135deg, var(--accent-teal), var(--accent-indigo))',
            width: '42px',
            height: '42px',
            borderRadius: '10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 15px 2px var(--accent-teal-glow)'
          }}>
            <Activity size={24} style={{ color: 'var(--text-primary)' }} className="pulse-glow" />
          </div>
          <div>
            <h1 style={{ fontSize: '1.8rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              MedRadar <span style={{ fontSize: '0.9rem', padding: '2px 8px', borderRadius: '4px', background: 'var(--border-subtle)', color: 'var(--accent-teal)' }}>CR Edition</span>
            </h1>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Actualización Médica Diaria Automatizada con IA para BINAS y SIBDI
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'hsla(224, 25%, 15%, 0.6)', padding: '4px 10px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Escanear últimos:</span>
            <select 
              value={scanDays} 
              onChange={(e) => setScanDays(Number(e.target.value))}
              style={{ background: 'transparent', border: 'none', color: 'var(--accent-teal)', fontWeight: '600', outline: 'none', cursor: 'pointer' }}
            >
              <option value={1} style={{background: 'var(--bg-app)'}}>1 día</option>
              <option value={2} style={{background: 'var(--bg-app)'}}>2 días</option>
              <option value={3} style={{background: 'var(--bg-app)'}}>3 días</option>
              <option value={5} style={{background: 'var(--bg-app)'}}>5 días</option>
            </select>
          </div>

          <button 
            onClick={handleManualScan} 
            disabled={scanning} 
            className="btn-primary"
          >
            <RefreshCw size={16} className={scanning ? 'animate-spin' : ''} style={{ animation: scanning ? 'spin 1.5s linear infinite' : 'none' }} />
            {scanning ? 'Escaneando...' : 'Sincronizar Radar'}
          </button>
          
          <button onClick={() => setShowSettings(true)} className="btn-secondary">
            <SettingsIcon size={16} />
            Configuración
          </button>

          <button onClick={handleClearAll} className="btn-secondary" style={{ borderColor: 'hsla(355, 85%, 55%, 0.3)', color: 'var(--accent-rose)' }} title="Restablecer base de datos">
            <Trash2 size={16} />
          </button>
        </div>
      </header>

      {/* Clinical Metrics & Alert Banner */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '20px', marginBottom: '32px' }}>
        <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ background: 'var(--accent-teal-glow)', padding: '12px', borderRadius: '50px', color: 'var(--accent-teal)' }}>
            <BookOpen size={24} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.5rem', fontWeight: '700' }}>{articles.length}</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Artículos Totales</p>
          </div>
        </div>

        <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ background: 'hsla(250, 85%, 62%, 0.1)', padding: '12px', borderRadius: '50px', color: 'var(--accent-indigo)' }}>
            <Activity size={24} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.5rem', fontWeight: '700' }}>{activeArticles}</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Nuevos en Radar</p>
          </div>
        </div>

        <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ background: 'hsla(145, 80%, 42%, 0.1)', padding: '12px', borderRadius: '50px', color: 'var(--accent-emerald)' }}>
            <Award size={24} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.5rem', fontWeight: '700' }}>{readArticles}</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Leídos / Revisados</p>
          </div>
        </div>

        <div className="glass-card" style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ background: 'hsla(38, 92%, 50%, 0.1)', padding: '12px', borderRadius: '50px', color: 'var(--accent-amber)' }}>
            <Layers size={24} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.5rem', fontWeight: '700' }}>{articles.filter(a => a.type === 'Guideline').length}</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Guías Clínicas</p>
          </div>
        </div>
      </div>

      {/* API Warning banner if Gemini key is missing */}
      {!settings.gemini_api_key && (
        <div className="glass-panel" style={{
          background: 'hsla(38, 92%, 50%, 0.1)',
          borderLeft: '4px solid var(--accent-amber)',
          padding: '16px 20px',
          borderRadius: '8px',
          marginBottom: '32px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px'
        }}>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <Shield size={20} style={{ color: 'var(--accent-amber)' }} />
            <div>
              <h4 style={{ color: 'var(--text-primary)', fontWeight: '600' }}>Falta configurar la Gemini API Key</h4>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                Los artículos se descargarán de PubMed, pero no se generarán los resúmenes clínicos estructurados en español ni el desglose PICO hasta que configures tu API Key.
              </p>
            </div>
          </div>
          <button onClick={() => setShowSettings(true)} className="btn-secondary" style={{ borderColor: 'var(--accent-amber)', color: 'var(--accent-amber)', fontSize: '0.85rem', padding: '6px 12px' }}>
            Configurar Ahora
          </button>
        </div>
      )}

      {/* Filter Tabs */}
      <div style={{
        display: 'flex',
        gap: '8px',
        marginBottom: '24px',
        borderBottom: '1px solid var(--border-subtle)',
        paddingBottom: '12px',
        overflowX: 'auto'
      }}>
        {specialties.map(spec => (
          <button
            key={spec}
            onClick={() => setActiveTab(spec)}
            style={{
              background: activeTab === spec ? 'var(--accent-teal-glow)' : 'transparent',
              border: activeTab === spec ? '1px solid var(--accent-teal)' : '1px solid transparent',
              color: activeTab === spec ? 'var(--accent-teal)' : 'var(--text-secondary)',
              padding: '8px 16px',
              borderRadius: '8px',
              fontFamily: 'var(--font-display)',
              fontWeight: '500',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'var(--transition-smooth)'
            }}
          >
            {spec === 'All' ? 'Ver Todos' : spec === 'General Medicine' ? 'Medicina General' : spec === 'Internal Medicine' ? 'Medicina Interna' : spec === 'Family Medicine' ? 'Medicina Familiar' : 'Pediatría'}
          </button>
        ))}
      </div>

      {/* Main Feed */}
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '300px', gap: '16px' }}>
          <RefreshCw size={40} className="animate-spin" style={{ color: 'var(--accent-teal)', animation: 'spin 1.5s linear infinite' }} />
          <p style={{ color: 'var(--text-secondary)' }}>Cargando radar científico...</p>
        </div>
      ) : filteredArticles.length === 0 ? (
        <div className="glass-panel animate-fade-in" style={{ padding: '60px 20px', textAlign: 'center', borderRadius: '12px' }}>
          <BookOpen size={48} style={{ color: 'var(--text-muted)', marginBottom: '16px' }} />
          <h3 style={{ fontSize: '1.4rem', color: 'var(--text-primary)', marginBottom: '8px' }}>El radar está despejado</h3>
          <p style={{ color: 'var(--text-secondary)', maxWidth: '500px', margin: '0 auto', fontSize: '0.95rem' }}>
            No se han encontrado artículos recientes para esta categoría. Haz clic en el botón de **Sincronizar Radar** arriba para buscar publicaciones recientes en PubMed.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {filteredArticles.map(art => (
            <article 
              key={art.id} 
              className="glass-card animate-fade-in"
              style={{
                borderLeft: art.status === 'new' ? '4px solid var(--accent-teal)' : '1px solid var(--border-subtle)',
                padding: '24px'
              }}
            >
              {/* Card Header Info */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <span className={`badge ${getBadgeTypeClass(art.type)}`}>
                    {art.type === 'Guideline' ? 'Guía Clínica' : art.type === 'Clinical Trial' ? 'Ensayo Clínico' : art.type === 'Review' ? 'Revisión / Meta-análisis' : 'Estudio'}
                  </span>
                  <span className="badge" style={{ background: 'hsla(224, 25%, 15%, 0.8)', color: 'var(--text-secondary)', border: '1px solid var(--border-subtle)' }}>
                    {art.specialty === 'General Medicine' ? 'Medicina General' : art.specialty === 'Internal Medicine' ? 'Medicina Interna' : art.specialty === 'Family Medicine' ? 'Medicina Familiar' : 'Pediatría'}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Calendar size={12} />
                    {art.pub_date}
                  </span>
                  <span>PMID: {art.pubmed_id}</span>
                </div>
              </div>

              {/* Title & Journal info */}
              <h2 style={{ fontSize: '1.35rem', marginBottom: '8px', lineHeight: '1.4', color: 'var(--text-primary)', fontWeight: '600' }}>
                {art.summary_es ? (art.title.includes('No Title') ? art.title : art.title) : art.title}
              </h2>
              <p style={{ fontStyle: 'italic', color: 'var(--accent-teal)', fontSize: '0.9rem', marginBottom: '6px', fontWeight: '500' }}>
                {art.journal}
              </p>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '16px' }}>
                Autores: {art.authors}
              </p>

              {/* Dynamic Summary Panel */}
              {art.summary_es ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {/* Take home message summary callout */}
                  <div style={{
                    background: 'hsla(174, 85%, 45%, 0.05)',
                    borderLeft: '3px solid var(--accent-teal)',
                    padding: '12px 16px',
                    borderRadius: '0 var(--radius-sm) var(--radius-sm) 0',
                    fontSize: '0.92rem',
                    lineHeight: '1.5',
                    color: 'var(--text-primary)',
                    fontWeight: '500'
                  }}>
                    <strong style={{ color: 'var(--accent-teal)', display: 'block', marginBottom: '4px', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Impacto Clínico / Conclusión Rápida</strong>
                    {art.take_home_message}
                  </div>

                  {/* Accordion Trigger */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px' }}>
                    <button
                      onClick={() => setExpandedArticle(expandedArticle === art.id ? null : art.id)}
                      className="btn-secondary"
                      style={{ padding: '6px 14px', fontSize: '0.85rem' }}
                    >
                      <BookOpen size={14} />
                      {expandedArticle === art.id ? 'Contraer Resumen Clínico' : 'Expandir Resumen en Español'}
                    </button>

                    {/* Quick Access Tools */}
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button 
                        onClick={() => copyToNotebookLMFormat(art)} 
                        className="btn-secondary" 
                        style={{ padding: '6px 12px', fontSize: '0.85rem' }}
                        title="Copiar análisis en formato estructurado para pegar en NotebookLM"
                      >
                        {copiedId === art.id ? <Check size={14} style={{ color: 'var(--accent-emerald)' }} /> : <Clipboard size={14} />}
                        {copiedId === art.id ? '¡Copiado!' : 'Copiar para NotebookLM'}
                      </button>

                      {/* Direct PubMed Link Button */}
                      <a 
                        href={`https://pubmed.ncbi.nlm.nih.gov/${art.pubmed_id}/`} 
                        target="_blank" 
                        rel="noreferrer" 
                        className="btn-primary" 
                        style={{ padding: '6px 12px', fontSize: '0.85rem' }}
                        onClick={() => handleStatusUpdate(art.id, 'read')}
                      >
                        <ExternalLink size={14} />
                        Ver en PubMed 📡
                      </a>
                    </div>
                  </div>

                  {/* Expanded Content Panel */}
                  {expandedArticle === art.id && (
                    <div className="glass-panel" style={{ padding: '20px', borderRadius: '8px', background: 'hsla(224, 25%, 8%, 0.5)', marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '16px', border: '1px solid var(--border-subtle)' }}>
                      <div>
                        <h4 style={{ color: 'var(--accent-teal)', fontSize: '0.95rem', fontWeight: '600', marginBottom: '6px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '4px' }}>RESUMEN METODOLÓGICO Y HALLAZGOS</h4>
                        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: '1.6', whiteSpace: 'pre-line' }}>{art.summary_es}</p>
                      </div>

                      {/* Structured PICO Grid */}
                      <div>
                        <h4 style={{ color: 'var(--accent-indigo)', fontSize: '0.95rem', fontWeight: '600', marginBottom: '8px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '4px' }}>DISEÑO CLÍNICO (PICO)</h4>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                          <div className="pico-box" style={{ margin: '0' }}>
                            <strong style={{ color: 'var(--accent-indigo)', fontSize: '0.75rem', display: 'block', textTransform: 'uppercase' }}>Población (P)</strong>
                            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{art.pico_structure?.population || 'No especificada.'}</span>
                          </div>
                          <div className="pico-box" style={{ margin: '0', borderLeftColor: 'var(--accent-teal)' }}>
                            <strong style={{ color: 'var(--accent-teal)', fontSize: '0.75rem', display: 'block', textTransform: 'uppercase' }}>Intervención (I)</strong>
                            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{art.pico_structure?.intervention || 'No especificada.'}</span>
                          </div>
                          <div className="pico-box" style={{ margin: '0', borderLeftColor: 'var(--accent-rose)' }}>
                            <strong style={{ color: 'var(--accent-rose)', fontSize: '0.75rem', display: 'block', textTransform: 'uppercase' }}>Comparador (C)</strong>
                            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{art.pico_structure?.comparator || 'No especificado.'}</span>
                          </div>
                          <div className="pico-box" style={{ margin: '0', borderLeftColor: 'var(--accent-emerald)' }}>
                            <strong style={{ color: 'var(--accent-emerald)', fontSize: '0.75rem', display: 'block', textTransform: 'uppercase' }}>Resultados / Out. (O)</strong>
                            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{art.pico_structure?.outcome || 'No especificado.'}</span>
                          </div>
                        </div>
                      </div>

                      {/* Level of evidence and limitations */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
                        <div>
                          <h4 style={{ color: 'var(--accent-emerald)', fontSize: '0.95rem', fontWeight: '600', marginBottom: '6px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '4px' }}>NIVEL DE EVIDENCIA</h4>
                          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: '1.5' }}>{art.evidence_level}</p>
                        </div>
                        <div>
                          <h4 style={{ color: 'var(--accent-rose)', fontSize: '0.95rem', fontWeight: '600', marginBottom: '6px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '4px' }}>SESGOS Y LIMITACIONES</h4>
                          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: '1.5' }}>{art.limitations}</p>
                        </div>
                      </div>

                      {/* Collapsible raw abstract */}
                      <div>
                        <details style={{ cursor: 'pointer' }}>
                          <summary style={{ color: 'var(--text-muted)', fontSize: '0.8rem', outline: 'none' }}>Ver Abstract Original en Inglés</summary>
                          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: '1.5', padding: '10px 0', borderTop: '1px dashed var(--border-subtle)', marginTop: '8px', whiteSpace: 'pre-line' }}>{art.abstract}</p>
                        </details>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                // Article without summary (missing API key default display)
                <div>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: '1.5', marginBottom: '14px', display: '-webkit-box', WebkitLineClamp: '3', WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {art.abstract}
                  </p>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--accent-amber)', fontSize: '0.8rem' }}>
                      <Info size={14} />
                      <span>Resumen en español desactivado (Falta Gemini API Key)</span>
                    </div>

                    <div style={{ display: 'flex', gap: '8px' }}>
                      <a 
                        href={`https://pubmed.ncbi.nlm.nih.gov/${art.pubmed_id}/`} 
                        target="_blank" 
                        rel="noreferrer" 
                        className="btn-primary" 
                        style={{ padding: '6px 12px', fontSize: '0.85rem' }}
                        onClick={() => handleStatusUpdate(art.id, 'read')}
                      >
                        <ExternalLink size={14} />
                        Ver en PubMed 📡
                      </a>
                    </div>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Global Config Glass Modal */}
      {showSettings && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          background: 'rgba(5, 5, 8, 0.85)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '20px'
        }}>
          <div className="glass-panel animate-fade-in" style={{
            maxWidth: '550px',
            width: '100%',
            padding: '28px',
            borderRadius: '16px',
            border: '1px solid var(--accent-indigo)'
          }}>
            <h2 style={{ fontSize: '1.6rem', color: 'var(--text-primary)', marginBottom: '18px', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <SettingsIcon size={24} style={{ color: 'var(--accent-indigo)' }} />
              Configuración MedRadar
            </h2>

            <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Gemini API Key */}
              <div>
                <label style={{ display: 'block', fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '6px', fontWeight: '500' }}>
                  Google Gemini API Key
                </label>
                <input
                  type="password"
                  placeholder="AIzaSy..."
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  style={{
                    width: '100%',
                    background: 'hsla(224, 20%, 8%, 0.8)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '8px',
                    padding: '10px 14px',
                    color: 'var(--text-primary)',
                    fontFamily: 'monospace',
                    fontSize: '0.9rem',
                    outline: 'none'
                  }}
                />
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                  Necesaria para generar traducciones y estructurar el resumen PICO y GRADE del Abstract. Puedes obtener una llave gratuita en Google AI Studio.
                </p>
              </div>

              {/* Max daily articles */}
              <div>
                <label style={{ display: 'block', fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '6px', fontWeight: '500' }}>
                  Máximo de Artículos a Procesar por Escaneo
                </label>
                <input
                  type="number"
                  min="5"
                  max="40"
                  value={settingsForm.max_daily_articles}
                  onChange={(e) => setSettingsForm({ ...settingsForm, max_daily_articles: e.target.value })}
                  style={{
                    width: '100%',
                    background: 'hsla(224, 20%, 8%, 0.8)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '8px',
                    padding: '10px 14px',
                    color: 'var(--text-primary)',
                    fontSize: '0.9rem',
                    outline: 'none'
                  }}
                />
              </div>

              {/* Form Actions */}
              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '10px' }}>
                <button
                  type="button"
                  onClick={() => setShowSettings(false)}
                  className="btn-secondary"
                  style={{ padding: '8px 16px' }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-accent"
                  style={{ padding: '8px 16px' }}
                >
                  <Check size={16} />
                  Guardar Configuración
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* NotebookLM Exporter Side-box widget */}
      <footer className="glass-panel" style={{
        marginTop: '60px',
        padding: '24px',
        borderRadius: '12px',
        background: 'linear-gradient(135deg, hsla(224, 24%, 10%, 0.9), hsla(250, 85%, 62%, 0.05))',
        border: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '20px'
      }}>
        <div style={{ display: 'flex', gap: '16px', alignItems: 'center', maxWidth: '600px' }}>
          <div style={{ background: 'hsla(250, 85%, 62%, 0.1)', color: 'var(--accent-indigo)', padding: '12px', borderRadius: '10px' }}>
            <FileText size={32} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '4px' }}>Exportar a NotebookLM</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', lineHeight: '1.4' }}>
              Para generar tus audios, presentaciones e infografías, haz clic en **"Copiar para NotebookLM"** en cualquiera de tus resúmenes traducidos, luego haz clic en el botón de la derecha para abrir tu espacio y pegarlo como fuente de texto de forma inmediata.
            </p>
          </div>
        </div>
        <div>
          <a 
            href="https://notebooklm.google/" 
            target="_blank" 
            rel="noreferrer" 
            className="btn-accent"
            style={{ textDecoration: 'none' }}
          >
            Abrir NotebookLM Oficial
            <ExternalLink size={16} />
          </a>
        </div>
      </footer>
    </div>
  );
}
