import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TopAgentsComponent } from './top-agents.component';
import { buildAgent as agent, buildCard } from '../../testing';

const buildAgent = (id: string, name: string, inboundCalls: number, outboundCalls: number) =>
  agent({ id, name, inboundCalls, outboundCalls });

describe('TopAgentsComponent', () => {
  let fixture: ComponentFixture<TopAgentsComponent>;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({ imports: [TopAgentsComponent] }).compileComponents();
    fixture = TestBed.createComponent(TopAgentsComponent);
    fixture.componentRef.setInput('card', buildCard('top-agents'));
  });

  afterEach(() => localStorage.clear());

  it('leaves out a direction that a company does not use', () => {
    const settings = { fields: ['inbound'] };
    fixture.componentRef.setInput('card', buildCard('top-agents', { settings }));
    fixture.detectChanges();
    expect(fixture.debugElement.query(By.css('app-top-inbound-agent'))).not.toBeNull();
    expect(fixture.debugElement.query(By.css('app-top-outbound-agent'))).toBeNull();
  });

  it('renders one shared card with both direction columns inside it', () => {
    fixture.detectChanges();
    // One card, not two — this is the whole point of the wrapper. The
    // children contribute .direction, never their own .panel card.
    expect(fixture.debugElement.queryAll(By.css('.panel')).length).toBe(1);
    expect(fixture.debugElement.queryAll(By.css('.direction')).length).toBe(2);
    expect(fixture.debugElement.query(By.css('app-top-inbound-agent'))).not.toBeNull();
    expect(fixture.debugElement.query(By.css('app-top-outbound-agent'))).not.toBeNull();
  });

  it('shows the shared card title, with each column labelled by direction only', () => {
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    // The card says "Top Agents" once; the columns say only which direction
    // they are. "Top Inbound Agent" per column would repeat it three times.
    expect(text).toContain('Top Agents');
    expect(text).toContain('Inbound');
    expect(text).toContain('Outbound');
    expect(text).not.toContain('Top Inbound Agent');
    expect(text).not.toContain('Top Outbound Agent');
  });

  it('passes the roster through to both children', () => {
    fixture.componentRef.setInput('agents', [
      buildAgent('A1', 'John Smith', 30, 4),
      buildAgent('A2', 'Sarah Johnson', 12, 19),
    ]);
    fixture.detectChanges();
    // Second pass: each child's tracker populates `top` from an effect, so
    // the first pass renders the empty state and the second the real values.
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    // Top inbound is John (30), top outbound is Sarah (19).
    expect(text).toContain('John Smith');
    expect(text).toContain('Sarah Johnson');
    expect(text).toContain('30');
    expect(text).toContain('19');
  });

  it('calls the columns what the company calls them, and shows people its way', () => {
    const labels = { inbound: 'Received', outbound: 'Made' };
    const card = buildCard('top-agents', { settings: { labels } });
    fixture.componentRef.setInput('card', { ...card, faces: 'initials' });
    fixture.componentRef.setInput('agents', [buildAgent('A1', 'John Smith', 30, 4)]);
    fixture.detectChanges();
    fixture.detectChanges();
    const texts = (selector: string) =>
      [...fixture.nativeElement.querySelectorAll(selector)].map((e) => e.textContent.trim());
    expect(texts('.label')).toEqual(['Received', 'Made']);
    expect(texts('app-avatar')).toEqual(['JS', 'JS']);
  });
});
