import { Type } from '@angular/core';
import { DataSource } from '../app/core/data-access/data-source.token';

/** What is not the same in every build. */
export interface Environment {
  /** True to show the sample data in src/assets/fixtures instead of asking the backend. */
  useMockFixtures: boolean;
  /** Only where a build may have the sample in it: a release has nothing that it doesn't use. */
  loadSample?: () => Promise<Type<DataSource>>;
}
