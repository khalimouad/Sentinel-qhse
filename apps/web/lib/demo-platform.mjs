// Interactive demo backend for Platform Administration (/demo/admin)

function page(items, q) {
  const limit = Math.min(Math.max(Number(q.get('limit') || 25) || 25, 1), 100);
  const offset = Math.max(Number(q.get('offset') || 0) || 0, 0);
  return { items: items.slice(offset, offset + limit), total: items.length };
}

function uid(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function ensureCompanies(s) {
  if (!Array.isArray(s.platformCompanies) || !s.platformCompanies.length) {
    s.platformCompanies = [
      {
        id: s.tenant.id,
        name: s.tenant.name,
        region: s.tenant.region || 'Afrique de l’Ouest',
        jurisdictions: Array.isArray(s.tenant.jurisdictions) ? [...s.tenant.jurisdictions] : ['CI', 'FR'],
        revision: s.tenant.revision || 1,
        sites: (s.sites || []).map((site) => ({
          id: site.id,
          name: site.name,
          countryCode: site.countryCode || 'CI',
          revision: site.revision || 1,
        })),
        accounts: (s.accounts || []).map((acc) => ({ ...acc })),
        events: Array.isArray(s.platformEvents) ? [...s.platformEvents] : [],
      },
    ];
  }
  return s.platformCompanies;
}

function syncPrimaryTenant(s, company) {
  if (company.id === s.tenant.id) {
    s.tenant.name = company.name;
    s.tenant.region = company.region;
    s.tenant.jurisdictions = [...company.jurisdictions];
    s.tenant.revision = company.revision;
    s.sites = company.sites.map((site) => ({ ...site }));
    s.accounts = company.accounts.map((acc) => ({ ...acc }));
    s.platformEvents = company.events.map((ev) => ({ ...ev }));
  }
}

function recordEvent(company, operation, note, before, after) {
  company.events.unshift({
    id: uid('pev'),
    operation,
    actorName: 'Alex Martin (Démo Admin)',
    note: String(note || 'Opération de démonstration'),
    occurredAt: new Date().toISOString(),
    before,
    after,
  });
}

export function demoPlatform(s, pathname, method, input, q) {
  const companies = ensureCompanies(s);
  const parts = pathname.split('/'); // ['platform', 'context'|'companies', companyId?, sub?, subId?, subAction?]
  const section = parts[1];

  if (section === 'context') {
    return { issuer: 'urn:sentinelle:demo' };
  }

  if (section !== 'companies') {
    throw new Error('Action d’administration non prise en charge dans la démonstration.');
  }

  const companyId = parts[2];

  // GET/POST /platform/companies
  if (!companyId) {
    if (method === 'GET') {
      const term = (q.get('search') || '').toLowerCase();
      const filtered = companies
        .filter((c) => `${c.name} ${c.region} ${c.jurisdictions.join(' ')}`.toLowerCase().includes(term))
        .map((c) => ({
          id: c.id,
          name: c.name,
          region: c.region,
          jurisdictions: c.jurisdictions,
        }));
      return page(filtered, q);
    }
    if (method === 'POST') {
      const name = String(input?.name || '').trim();
      const region = String(input?.region || '').trim();
      if (!name || !region) throw new Error('Le nom et la région sont obligatoires.');
      const jurisdictions = Array.isArray(input?.jurisdictions)
        ? input.jurisdictions.map((x) => String(x).trim().toUpperCase()).filter(Boolean)
        : [];
      const created = {
        id: uid('comp'),
        name,
        region,
        jurisdictions: jurisdictions.length ? jurisdictions : ['FR'],
        revision: 1,
        sites: [],
        accounts: [],
        events: [],
      };
      recordEvent(created, 'company_created', input?.note, null, {
        name: created.name,
        region: created.region,
        jurisdictions: created.jurisdictions,
      });
      companies.unshift(created);
      return { id: created.id };
    }
    throw new Error('Méthode non prise en charge.');
  }

  const company = companies.find((c) => c.id === companyId);
  if (!company) throw new Error('Entreprise fictive introuvable.');

  // GET /platform/companies/:id
  if (parts.length === 3 && method === 'GET') {
    return {
      id: company.id,
      name: company.name,
      region: company.region,
      jurisdictions: company.jurisdictions,
      revision: company.revision,
      sites: company.sites,
      accountCount: company.accounts.length,
      eventCount: company.events.length,
    };
  }

  const sub = parts[3];

  // POST /platform/companies/:id/metadata
  if (sub === 'metadata' && method === 'POST') {
    const before = { name: company.name, region: company.region, jurisdictions: [...company.jurisdictions] };
    company.name = String(input?.name || company.name).trim();
    company.region = String(input?.region || company.region).trim();
    if (Array.isArray(input?.jurisdictions)) {
      company.jurisdictions = input.jurisdictions.map((x) => String(x).trim().toUpperCase()).filter(Boolean);
    }
    company.revision += 1;
    recordEvent(company, 'company_updated', input?.note, before, {
      name: company.name,
      region: company.region,
      jurisdictions: [...company.jurisdictions],
    });
    syncPrimaryTenant(s, company);
    return { id: company.id };
  }

  // POST /platform/companies/:id/sites  OR  /platform/companies/:id/sites/:siteId/metadata
  if (sub === 'sites' && method === 'POST') {
    if (parts[4] && parts[5] === 'metadata') {
      const site = company.sites.find((x) => x.id === parts[4]);
      if (!site) throw new Error('Site introuvable.');
      const before = { name: site.name, countryCode: site.countryCode };
      site.name = String(input?.name || site.name).trim();
      site.countryCode = String(input?.countryCode || site.countryCode).trim().toUpperCase();
      site.revision = (site.revision || 1) + 1;
      company.revision += 1;
      recordEvent(company, 'site_updated', input?.note, before, {
        name: site.name,
        countryCode: site.countryCode,
      });
      syncPrimaryTenant(s, company);
      return { id: site.id };
    }
    const name = String(input?.name || '').trim();
    const countryCode = String(input?.countryCode || 'FR').trim().toUpperCase();
    if (!name) throw new Error('Le nom du site est obligatoire.');
    const site = { id: uid('site'), name, countryCode, revision: 1 };
    company.sites.push(site);
    company.revision += 1;
    recordEvent(company, 'site_created', input?.note, null, { name: site.name, countryCode: site.countryCode });
    syncPrimaryTenant(s, company);
    return { id: site.id };
  }

  // GET / POST /platform/companies/:id/accounts
  if (sub === 'accounts') {
    if (method === 'GET') {
      const role = q.get('role') || 'all';
      const status = q.get('status') || 'all';
      const term = (q.get('search') || '').toLowerCase();
      const filtered = company.accounts.filter(
        (x) =>
          (role === 'all' || x.role === role) &&
          (status === 'all' || x.enabled === (status === 'active')) &&
          `${x.name} ${x.subject}`.toLowerCase().includes(term),
      );
      return page(filtered, q);
    }
    if (method === 'POST') {
      const name = String(input?.name || '').trim();
      const subject = String(input?.subject || '').trim();
      if (!name || !subject) throw new Error('Le nom et l’identifiant subject sont obligatoires.');
      const account = {
        id: uid('usr'),
        name,
        issuer: 'urn:sentinelle:demo',
        subject,
        role: String(input?.role || 'reader'),
        enabled: true,
        revision: 1,
        allSites: Boolean(input?.allSites ?? true),
        siteIds: Array.isArray(input?.siteIds) ? input.siteIds : [],
      };
      company.accounts.unshift(account);
      company.revision += 1;
      recordEvent(company, 'account_created', input?.note, null, {
        name: account.name,
        role: account.role,
        allSites: account.allSites,
      });
      syncPrimaryTenant(s, company);
      return { id: account.id };
    }
  }

  // POST /platform/companies/:id/access
  if (sub === 'access' && method === 'POST') {
    const account = company.accounts.find((a) => a.id === input?.userId);
    if (!account) throw new Error('Compte introuvable.');
    const before = {
      role: account.role,
      enabled: account.enabled,
      allSites: account.allSites,
      siteIds: [...account.siteIds],
    };
    account.role = String(input?.role || account.role);
    account.enabled = Boolean(input?.enabled);
    account.allSites = Boolean(input?.allSites);
    account.siteIds = account.allSites ? [] : Array.isArray(input?.siteIds) ? input.siteIds : [];
    account.revision = (account.revision || 1) + 1;
    company.revision += 1;
    recordEvent(company, 'access_updated', input?.note, before, {
      role: account.role,
      enabled: account.enabled,
      allSites: account.allSites,
      siteIds: [...account.siteIds],
    });
    syncPrimaryTenant(s, company);
    return { id: account.id };
  }

  // GET /platform/companies/:id/history
  if (sub === 'history' && method === 'GET') {
    const term = (q.get('search') || '').toLowerCase();
    const operation = q.get('operation') || 'all';
    const filtered = company.events.filter(
      (ev) =>
        (operation === 'all' || ev.operation === operation) &&
        `${ev.operation} ${ev.actorName} ${ev.note}`.toLowerCase().includes(term),
    );
    return page(filtered, q);
  }

  throw new Error('Action d’administration non prise en charge dans la démonstration.');
}
