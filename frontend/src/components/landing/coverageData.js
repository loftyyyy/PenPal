/* Which tool covers which test category. Checked against the backend:
   - nmap: service detection (-sV); flags exposed admin/database ports and
     disclosed service versions (finding_normalizer.normalize_nmap_result)
   - dig, whois: recon only, no findings
   - WhatWeb: technology fingerprint; version disclosure findings
   - OWASP ZAP: alerts categorised by CWE/tag (finding_normalizer.CWE_CATEGORY)
   - HTTP checks: profiles config_baseline, session, access_control,
     auth_limited (services/http_checks.py); evidence is replayable as curl
   'full' = a dedicated check; 'partial' = incidental coverage. */

export const TOOLS = [
  { id: 'nmap', name: 'nmap' },
  { id: 'dns', name: 'dig/whois' },
  { id: 'whatweb', name: 'WhatWeb' },
  { id: 'zap', name: 'OWASP ZAP' },
  { id: 'http', name: 'HTTP checks' },
]

export const COVERAGE = [
  {
    category: 'Discovery',
    checks: 'Hosts, open ports, DNS records, technology stack',
    tools: { nmap: 'full', dns: 'full', whatweb: 'full' },
  },
  {
    category: 'Authentication',
    checks: 'Weak test-account passwords, username enumeration, lockout (opt-in)',
    tools: { http: 'full' },
  },
  {
    category: 'Access control',
    checks: 'Unauthenticated access, role separation, CSRF',
    tools: { zap: 'partial', http: 'full' },
  },
  {
    category: 'Input validation',
    checks: 'SQL injection, XSS',
    tools: { zap: 'full' },
  },
  {
    category: 'Sessions',
    checks: 'HttpOnly, Secure and SameSite cookie flags',
    tools: { zap: 'full', http: 'full' },
  },
  {
    category: 'Configuration',
    checks: 'Security headers, CORS, error pages, HTTPS and HSTS, exposed services, version banners',
    tools: { nmap: 'full', whatweb: 'partial', zap: 'full', http: 'full' },
  },
]
