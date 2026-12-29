import { defaultSettings } from '../../../app/core/config/card-settings';
import { LIMIT_NAMES } from '../../../app/core/policies/status-thresholds.policy';
import { buildDraft } from '../../testing/companies';
import { showForm } from '../../testing/form';
import { LimitsComponent } from './limits.component';

describe('LimitsComponent', () => {
  const [first] = LIMIT_NAMES;

  it('has every limit, and changes only one of them', () => {
    const company = buildDraft();
    const { all, enter } = showForm(LimitsComponent, { company });
    expect(all('app-limit-fields').length).toBe(LIMIT_NAMES.length);
    const before = company.config().thresholds;
    enter('input', '1');
    const after = company.config().thresholds;
    expect(after[first]).not.toEqual(before[first]);
    expect({ ...after, [first]: before[first] }).toEqual(before);
  });

  it('says what is wrong beside the limit', () => {
    const company = buildDraft();
    const { all, enter } = showForm(LimitsComponent, { company });
    enter('input', '99');
    const said = all('.problem').map((problem) => problem.textContent);
    expect(said[0]).toBe('Has amber and red the wrong way round');
    expect(said.slice(1).join('')).toBe('');
  });

  // Otherwise it would seem that a change here does nothing.
  it('names the cards that have a limit of their own', () => {
    const limits = { slaPercent: { warning: 95, critical: 90 } };
    const modules = { sla: { ...defaultSettings('sla'), limits } };
    const { all } = showForm(LimitsComponent, { company: buildDraft({ config: { modules } }) });
    const [link, ...others] = all<HTMLAnchorElement>('a');
    expect([link.textContent, link.hash, others.length]).toEqual(['SLA', '#/acme/cards/sla', 0]);
  });
});
