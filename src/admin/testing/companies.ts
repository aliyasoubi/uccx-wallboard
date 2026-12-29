import { AppConfig, DEFAULT_CONFIG } from '../../app/core/config/app-config';
import { SavedCompany } from '../admin-api';
import { CompanyDraft } from '../companies/company-draft';
import { NO_SERVER, ServerSettings } from '../companies/server-settings';
import { toFiles } from '../companies/settings';

type Changes = Partial<Omit<SavedCompany, 'config' | 'server'>> & {
  config?: Partial<AppConfig>;
  server?: Partial<ServerSettings>;
};

/** A company as it is saved, with the usual settings except for these. */
export function buildSaved({ config, server, ...others }: Changes = {}): SavedCompany {
  const files = toFiles({
    config: { ...DEFAULT_CONFIG, ...config },
    server: { ...NO_SERVER, ...server },
  });
  return { name: 'acme', revision: '1', ...files, ...others };
}

/** The same, opened to work on it. */
export function buildDraft(changes?: Changes): CompanyDraft {
  return new CompanyDraft(buildSaved(changes));
}
