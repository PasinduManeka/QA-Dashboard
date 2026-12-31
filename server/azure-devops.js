import { config } from './config.js';

const apiVersion = '7.1';

function headers() {
  const pat = process.env.ADO_PAT;
  if (!pat) throw new Error('Azure DevOps PAT is not configured. Set ADO_PAT in .env.');
  const encoded = Buffer.from(`:${pat}`).toString('base64');
  return { Authorization: `Basic ${encoded}`, 'Content-Type': 'application/json' };
}

async function adoFetch(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { ...headers(), ...options.headers } });
  if (!response.ok) {
    const details = await response.text();
    console.error(`Azure DevOps request failed (${response.status}): ${details.slice(0, 500)}`);
    throw new Error(`Azure DevOps returned HTTP ${response.status}.`);
  }
  return response.json();
}

function chunks(values, size) {
  const result = [];
  for (let index = 0; index < values.length; index += size) result.push(values.slice(index, index + size));
  return result;
}

function hasQaTag(tags = '') {
  const qaTags = new Set(config.qaTags.map((tag) => tag.toLocaleLowerCase()));
  return tags.split(';').map((tag) => tag.trim().toLocaleLowerCase()).some((tag) => qaTags.has(tag));
}

export async function getCommittedWorkItems() {
  const org = encodeURIComponent(config.organization);
  const project = encodeURIComponent(config.project);
  const servers = config.servers.map((name) => `'${name.replaceAll("'", "''")}'`).join(',');
  const state = config.requiredState || 'Committed';
  const wiql = `SELECT [System.Id] FROM WorkItems WHERE [System.TeamProject] = @project AND [System.State] = '${state.replaceAll("'", "''")}' AND [Custom.Server] IN (${servers}) ORDER BY [System.ChangedDate] DESC`;
  const queryUrl = `https://dev.azure.com/${org}/${project}/_apis/wit/wiql?api-version=${apiVersion}&$top=20000`;
  const query = await adoFetch(queryUrl, { method: 'POST', body: JSON.stringify({ query: wiql }) });
  const ids = (query.workItems || []).map((item) => item.id);
  const records = [];

  for (const batch of chunks(ids, 200)) {
    if (!batch.length) continue;
    const url = `https://dev.azure.com/${org}/_apis/wit/workitemsbatch?api-version=${apiVersion}`;
    const result = await adoFetch(url, {
      method: 'POST',
      body: JSON.stringify({
        ids: batch,
        fields: ['System.Id', 'System.WorkItemType', 'System.Title', 'System.AssignedTo', 'System.Tags', 'System.ChangedDate', 'Custom.Server', config.testingStatusField],
      }),
    });
    records.push(...(result.value || []));
  }

  const allowedTypes = new Set(config.workItemTypes.map((type) => type.toLocaleLowerCase()));
  const allowedServers = new Set(config.servers.map((name) => name.toLocaleLowerCase()));
  return records
    .map(({ id, fields = {} }) => ({
      id,
      type: fields['System.WorkItemType'] || 'Unknown',
      title: fields['System.Title'] || '(untitled)',
      developer: fields['System.AssignedTo']?.displayName || fields['System.AssignedTo'] || 'Unassigned',
      changedDate: fields['System.ChangedDate'] || null,
      server: fields['Custom.Server'] || '',
      tags: fields['System.Tags'] || '',
      testingStatus: fields[config.testingStatusField] || '',
      url: `https://dev.azure.com/${config.organization}/${config.project}/_workitems/edit/${id}`,
    }))
    .filter((item) => allowedTypes.has(item.type.toLocaleLowerCase()))
    .filter((item) => allowedServers.has(item.server.toLocaleLowerCase()))
    .filter((item) => String(item.testingStatus).toLocaleLowerCase() === config.requiredTestingStatus.toLocaleLowerCase())
    .filter((item) => !hasQaTag(item.tags))
    .sort((left, right) => new Date(right.changedDate || 0) - new Date(left.changedDate || 0));
}
