import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AgentOfMonth } from '../../core/models';
import { buildCard } from '../../testing';
import { AgentOfMonthComponent } from './agent-of-month.component';

const winner = (id: number, name: string | null = `Winner ${id}`): AgentOfMonth => ({
  agentId: `A${id}`,
  name,
  photoUrl: null,
});

describe('AgentOfMonthComponent', () => {
  let fixture: ComponentFixture<AgentOfMonthComponent>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AgentOfMonthComponent] }).compileComponents();
    fixture = TestBed.createComponent(AgentOfMonthComponent);
    element = fixture.nativeElement;
    fixture.componentRef.setInput('card', buildCard('agent-of-month'));
  });

  const show = (...agents: AgentOfMonth[]) => {
    fixture.componentRef.setInput('agents', agents);
    fixture.detectChanges();
  };
  const texts = (selector: string) =>
    [...element.querySelectorAll(selector)].map((e) => e.textContent!.trim());

  it('says so when there is no winner', () => {
    show();
    expect(texts('.panel-message')).toEqual(['No winner yet']);
    expect(element.querySelector('.winner')).toBeNull();
  });

  it('shows a single winner without a podium or a rank', () => {
    show(winner(1));
    expect(texts('h2')).toEqual(['Agent of the Month']);
    expect(texts('.name')).toEqual(['Winner 1']);
    expect(element.querySelector('.podium')).toBeNull();
    expect(element.querySelector('.rank')).toBeNull();
  });

  it('lists several winners by rank, the first with the largest picture', () => {
    document.body.append(element);
    show(winner(1), winner(2), winner(3));
    expect(texts('h2')).toEqual(['Agents of the Month']);
    expect(texts('.name')).toEqual(['Winner 1', 'Winner 2', 'Winner 3']);
    expect(texts('.rank')).toEqual(['1', '2', '3']);
    const [first, second, third] = [...element.querySelectorAll('app-avatar')].map(
      (avatar) => (avatar as HTMLElement).offsetWidth,
    );
    expect(first).toBeGreaterThan(second);
    expect(second).toBe(third);
  });

  it('leaves a title alone that the company wrote', () => {
    const settings = { title: 'Our heroes' };
    fixture.componentRef.setInput('card', buildCard('agent-of-month', { settings }));
    show(winner(1), winner(2));
    expect(texts('h2')).toEqual(['Our heroes']);
  });

  it('puts first place in the middle of three, and on the left of two', () => {
    document.body.append(element);
    const leftToRight = () =>
      [...element.querySelectorAll('.winner')]
        .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
        .map((e) => e.querySelector('.rank')!.textContent!.trim());

    show(winner(1), winner(2), winner(3));
    expect(leftToRight()).toEqual(['2', '1', '3']);
    show(winner(1), winner(2));
    expect(leftToRight()).toEqual(['1', '2']);
  });

  it('shows no more than three', () => {
    show(winner(1), winner(2), winner(3), winner(4));
    expect(texts('.name').length).toBe(3);
  });

  it('marks a winner whose name is unknown', () => {
    show(winner(1, null));
    expect(texts('.name')).toEqual(['—']);
    expect(element.querySelector('app-avatar svg')).not.toBeNull();
  });

  it('keeps the other photos when one fails to load', () => {
    const photo = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
    show({ ...winner(1), photoUrl: photo }, { ...winner(2), photoUrl: photo + '#2' });
    element.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(element.querySelectorAll('app-avatar svg').length).toBe(1);
    expect(element.querySelectorAll('img').length).toBe(1);
  });
});
