import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HeaderComponent } from './header.component';

describe('HeaderComponent', () => {
  let fixture: ComponentFixture<HeaderComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HeaderComponent] }).compileComponents();
    fixture = TestBed.createComponent(HeaderComponent);
    fixture.componentRef.setInput('title', 'Our Wallboard');
    fixture.detectChanges();
  });

  it('shows the title', () => {
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('Our Wallboard');
  });

  it('shows the logo, or the usual one when it cannot be loaded', () => {
    const logo = (): HTMLImageElement => fixture.nativeElement.querySelector('.logo');
    const show = (address: string) => {
      fixture.componentRef.setInput('logo', address);
      fixture.detectChanges();
    };
    show('data:image/png;base64,broken');
    logo().dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(logo().getAttribute('src')).toBe('assets/logo.svg');

    show('data:image/png;base64,works');
    expect(logo().getAttribute('src')).toBe('data:image/png;base64,works');
  });

  describe('state', () => {
    const show = (inputs: Record<string, unknown>) => {
      for (const [name, value] of Object.entries(inputs)) {
        fixture.componentRef.setInput(name, value);
      }
      fixture.detectChanges();
      const state: HTMLElement = fixture.nativeElement.querySelector('.state');
      return { text: state.textContent!.trim(), icon: state.querySelector('app-icon')?.className };
    };
    const ago = (seconds: number) =>
      new Date(fixture.componentInstance.now().getTime() - 1000 * seconds);

    it('is live while the numbers are up to date', () => {
      expect(show({ connection: 'live', lastUpdated: ago(1) }).text).toBe('Live');
      expect(fixture.nativeElement.querySelector('.dot--live')).not.toBeNull();
    });

    // Also after a first try that failed: there is no age to count yet.
    it('is not live before the first numbers', () => {
      for (const connection of ['connecting', 'stale', 'live']) {
        expect(show({ connection })).toEqual({ text: 'Connecting…', icon: undefined });
        expect(fixture.nativeElement.querySelector('.dot--live')).toBeNull();
      }
    });

    it('counts how old the numbers are when updates are late', () => {
      const late = 'ti ti-alert-triangle';
      expect(show({ connection: 'stale', lastUpdated: ago(40) })).toEqual({
        text: 'Updated 40 s ago',
        icon: late,
      });
      expect(show({ lastUpdated: ago(150) }).text).toBe('Updated 2 min ago');
    });

    it('expects no update sooner than the settings ask for one', () => {
      const inputs = { connection: 'live', lastUpdated: ago(25), pollIntervalMs: 15_000 };
      expect(show(inputs).text).toBe('Live');
      expect(show({ lastUpdated: ago(31) }).text).toBe('Updated 31 s ago');
    });

    // Plain "Live" would vouch for numbers that are no longer updated.
    it('says when only a part of the numbers is up to date', () => {
      const inputs = { connection: 'live', lastUpdated: ago(1), hasOldNumbers: true };
      expect(show(inputs).text).toBe('Partly out of date');
    });

    it('says when some numbers never arrived, and warns once that is no first try', () => {
      const inputs = { connection: 'live', lastUpdated: ago(1) };
      const text = 'Some numbers missing';
      expect(show({ ...inputs, missing: 'waiting' })).toEqual({ text, icon: undefined });
      expect(fixture.nativeElement.querySelector('.dot--live')).toBeNull();
      expect(show({ missing: 'failed' })).toEqual({ text, icon: 'ti ti-alert-triangle' });
      expect(show({ missing: undefined }).text).toBe('Live');
    });

    // The band under it can be switched off, so this has to say it as well.
    it('says that the connection is lost, with an icon and in red', () => {
      expect(show({ connection: 'error', lastUpdated: ago(1) })).toEqual({
        text: 'Connection lost',
        icon: 'ti ti-alert-octagon',
      });
      const { color } = fixture.nativeElement.querySelector('.state').style;
      expect(color).toBe('var(--color-status-critical)');
    });
  });

  it('says when the numbers are made up', () => {
    expect(fixture.nativeElement.textContent).not.toContain('Sample');
    fixture.componentRef.setInput('isSample', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Sample numbers');
  });

  it('advances the displayed clock every second', () => {
    // jasmine.clock() fakes both timers AND Date together (via mockDate),
    // unlike Angular's fakeAsync/tick() which only fakes timer scheduling —
    // asserting on real Date deltas under fakeAsync is flaky because the
    // interval callback still reads the real, unfaked wall clock.
    //
    // Deliberately NOT using the shared `fixture`/`component` from
    // beforeEach here: that fixture is constructed before this test body
    // runs, so HeaderComponent's constructor would already have captured
    // the real (unmocked) Date by the time jasmine.clock().mockDate() is
    // installed below. Creating a fresh component after mocking the clock
    // ensures its initial `signal(new Date())` read is the mocked time too.
    const baseTime = new Date('2026-07-21T08:00:00Z');
    jasmine.clock().install();
    jasmine.clock().mockDate(baseTime);
    let localFixture: ComponentFixture<HeaderComponent> | undefined;
    try {
      localFixture = TestBed.createComponent(HeaderComponent);
      localFixture.componentRef.setInput('title', 'Our Wallboard');
      localFixture.detectChanges();
      expect(localFixture.componentInstance.now().getTime()).toBe(baseTime.getTime());

      jasmine.clock().tick(1000);
      expect(localFixture.componentInstance.now().getTime()).toBe(baseTime.getTime() + 1000);

      jasmine.clock().tick(3000);
      expect(localFixture.componentInstance.now().getTime()).toBe(baseTime.getTime() + 4000);
    } finally {
      localFixture?.destroy();
      jasmine.clock().uninstall();
    }
  });

  it('clears the clock interval on destroy (no leaked timer)', () => {
    const clearIntervalSpy = spyOn(window, 'clearInterval').and.callThrough();
    fixture.detectChanges();
    fixture.destroy();
    expect(clearIntervalSpy).toHaveBeenCalled();
  });
});
