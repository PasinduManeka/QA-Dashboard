export const config = {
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
  testingStatusField: 'Microsoft.VSTS.CMMI.UserAcceptanceTest',
  requiredTestingStatus: 'Ready',
};
