import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, saveSettings } from './config.js';
import { getCommittedWorkItems } from './azure-devops.js';
import { authConfigured, getAdminData, installAuthRoutes, requirePermission, saveAdminData, sessionMiddleware } from './auth.js';

const app = express();
const port = Number(process.env.PORT || 3001);
const here = path.dirname(fileURLToPath(import.meta.url));
app.use(express.json({ limit: '32kb' }));
app.use(sessionMiddleware);
installAuthRoutes(app);

function validateSettings(value) {
  const errors = [];
  const cleanList = (name, entries) => {
    if (!Array.isArray(entries) || entries.length === 0) { errors.push(`${name} must contain at least one value.`); return []; }
    const cleaned = entries.map((entry) => typeof entry === 'string' ? entry.trim() : '');
    if (cleaned.some((entry) => !entry)) errors.push(`${name} cannot contain blank values.`);
    if (new Set(cleaned.map((entry) => entry.toLocaleLowerCase())).size !== cleaned.length) errors.push(`${name} cannot contain duplicates.`);
    return cleaned;
  };
  if (!value || typeof value !== 'object') return { errors: ['Settings payload is required.'] };
  const settings = {
    servers: cleanList('Servers', value.servers),
    workItemTypes: cleanList('Work item types', value.workItemTypes),
    qaTags: cleanList('QA member tags', value.qaTags),
    requiredState: typeof value.requiredState === 'string' ? value.requiredState.trim() : '',
    requiredTestingStatus: typeof value.requiredTestingStatus === 'string' ? value.requiredTestingStatus.trim() : '',
  };
  if (!settings.requiredState) errors.push('Required state cannot be blank.');
  if (!settings.requiredTestingStatus) errors.push('Required Testing status cannot be blank.');
  if (errors.length) return { errors };
  return { settings };
}

app.get('/api/health', (_request, response) => {
  response.json({ ready: Boolean(process.env.ADO_PAT), azureDevOpsConfigured: Boolean(process.env.ADO_PAT) });
});

app.get('/api/settings', requirePermission('settings.manage'), (_request, response) => {
  response.json({ servers: config.servers, workItemTypes: config.workItemTypes, qaTags: config.qaTags, requiredState: config.requiredState, requiredTestingStatus: config.requiredTestingStatus, configured: authConfigured });
});

app.put('/api/settings', requirePermission('settings.manage'), (request, response) => {
  const result = validateSettings(request.body);
  if (result.errors) return response.status(400).json({ error: result.errors.join(' ') });
  saveSettings(result.settings);
  response.json({ ok: true, settings: result.settings });
});

app.get('/api/admin', requirePermission('users.manage'), (_request, response) => response.json(getAdminData()));
app.put('/api/admin', requirePermission('users.manage'), async (request, response) => {
  try { await saveAdminData(request.body); response.json({ ok: true }); }
  catch (error) { response.status(400).json({ error: error.message || 'Could not save administration data.' }); }
});

app.get('/api/work-items', requirePermission('work-items.view'), async (_request, response) => {
  try {
    const items = await getCommittedWorkItems();
    const servers = config.servers.map((name) => ({ name, items: items.filter((item) => item.server.toLocaleLowerCase() === name.toLocaleLowerCase()) }));
    response.json({ updatedAt: new Date().toISOString(), servers });
  } catch (error) {
    response.status(502).json({ error: error.message || 'Could not load Azure DevOps work items.' });
  }
});

if (process.env.NODE_ENV === 'production') {
  const dist = path.resolve(here, '../dist');
  app.use((request, response, next) => {
    if (!request.path.startsWith('/api/') && !request.path.startsWith('/auth/')) return requirePermission('work-items.view')(request, response, next);
    next();
  });
  app.use(express.static(dist));
  app.get('*', (_request, response) => response.sendFile(path.join(dist, 'index.html')));
}

app.listen(port, () => console.log(`QA dashboard API listening on http://localhost:${port}`));
