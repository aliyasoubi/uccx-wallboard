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
