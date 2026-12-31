import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const settingsPath = path.resolve(here, '../data/settings.json');
const defaults = {
  organization: process.env.ADO_ORG || 'cisidevelopment',
  project: process.env.ADO_PROJECT || 'CISI',
  servers: ['Staging', 'Staging2', 'Staging3', 'Staging4', 'Staging5', 'Staging6', 'Staging7', 'Regression'],
  workItemTypes: [
    'Small Work Request',
    'Medium Work Request',
    'Bug',
    'Technical Debt',
    'Additional Work',
    'UX',
  ],
  qaTags: ['pasindu', 'Dinithi', 'Sandani', 'Sillie', 'Silvester'],
  requiredState: 'Committed',
  testingStatusField: 'Microsoft.VSTS.CMMI.UserAcceptanceTest',
  requiredTestingStatus: 'Ready',
};

export function getSettings() {
  let saved;
  try {
    saved = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (saved) Object.assign(defaults, saved);
  return defaults;
}

export function saveSettings(settings) {
  fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
  const temporaryPath = `${settingsPath}.tmp`;
  fs.writeFileSync(temporaryPath, `${JSON.stringify(settings, null, 2)}\n`, { mode: 0o600 });
  fs.renameSync(temporaryPath, settingsPath);
  Object.assign(defaults, settings);
  return defaults;
}

export const config = getSettings();
