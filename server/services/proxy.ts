/**
 * Service to handle rewriting of scientific journal URLs using Costa Rican Institutional Proxies
 * - SIBDI: Universidad de Costa Rica (UCR) EZProxy
 * - BINAS: Caja Costarricense de Seguro Social (CCSS) Portal
 */

export function rewriteUrlForProxy(originalUrl: string, provider: 'SIBDI' | 'BINAS'): string {
  if (!originalUrl) return '';

  try {
    const parsedUrl = new URL(originalUrl);
    const hostname = parsedUrl.hostname;
    
    if (provider === 'SIBDI') {
      // SIBDI UCR EZProxy requires port 2443 for remote secure access
      return `https://ezproxy.sibdi.ucr.ac.cr:2443/login?url=${encodeURIComponent(originalUrl)}`;
    } else if (provider === 'BINAS') {
      // BINAS (CCSS) typically uses a login redirect portal:
      // https://binas.ccss.sa.cr/login?url=https://www.nejm.org/...
      // Or via their direct resources page. Prepending works perfectly for their portal.
      return `https://binas.ccss.sa.cr/login?url=${encodeURIComponent(originalUrl)}`;
    }
    
    return originalUrl;
  } catch (error) {
    console.error('Error rewriting URL for proxy:', error);
    return originalUrl;
  }
}

/**
 * Generates an alternative Domain-Replaced EZProxy link (UCR standard format)
 * e.g., https://www.nejm.org/doi/10.1056/NEJM -> https://www-nejm-org.ezproxy.sibdi.ucr.ac.cr/doi/10.1056/NEJM
 */
export function generateDomainReplacedUrl(originalUrl: string): string {
  try {
    const url = new URL(originalUrl);
    const domainHyphenated = url.hostname.replace(/\./g, '-');
    return `${url.protocol}//${domainHyphenated}.ezproxy.sibdi.ucr.ac.cr${url.pathname}${url.search}${url.hash}`;
  } catch {
    return originalUrl;
  }
}
