import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { getCommittedWorkItems } from './azure-devops.js';

const app = express();
const port = Number(process.env.PORT || 3001);
const here = path.dirname(fileURLToPath(import.meta.url));

app.get('/api/health', (_request, response) => {
  response.json({ ready: Boolean(process.env.ADO_PAT), azureDevOpsConfigured: Boolean(process.env.ADO_PAT) });
});

app.get('/api/work-items', async (_request, response) => {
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
  app.use(express.static(dist));
  app.get('*', (_request, response) => response.sendFile(path.join(dist, 'index.html')));
}

app.listen(port, () => console.log(`QA dashboard API listening on http://localhost:${port}`));
