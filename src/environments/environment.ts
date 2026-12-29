import { Environment } from './environment.model';

// Used by npm start, and for the preview in the admin.
export const environment: Environment = {
  useMockFixtures: true,
  loadSample: async () =>
    (await import('../app/core/data-access/sample/sample-data-source')).SampleDataSource,
};
