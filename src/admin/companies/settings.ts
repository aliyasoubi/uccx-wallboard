import { AppConfig, parseConfig, toConfigFile } from '../../app/core/config/app-config';
import { Settings } from '../admin-api';
import { parseServer, ServerSettings } from './server-settings';

/** All that can be set for a company. */
export interface CompanySettings {
  config: AppConfig;
  server: ServerSettings;
}

/** The settings as their files hold them: without what is as usual. */
export function toFiles({ config, server }: CompanySettings): Settings {
  // As JSON and back, because it leaves out what is undefined, and so can be compared.
  return JSON.parse(JSON.stringify({ config: toConfigFile(config), server }));
}

/** Reads the files the way a board does, so that the admin says exactly what would happen on a
 * wall. `problems` are the mistakes in them, a sentence each. */
export function readFiles(files: { config?: unknown; server?: unknown }): CompanySettings & {
  problems: readonly string[];
} {
  const problems: string[] = [];
  const report = (problem: string) => void problems.push(problem);
  return {
    config: parseConfig(files.config, report),
    server: parseServer(files.server, report),
    problems,
  };
}
