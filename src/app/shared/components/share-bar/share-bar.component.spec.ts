import { TestBed } from '@angular/core/testing';
import { ShareBarComponent } from './share-bar.component';

describe('ShareBarComponent', () => {
  it('is as long as the share, in the color of its severity', () => {
    const fixture = TestBed.createComponent(ShareBarComponent);
    fixture.componentRef.setInput('share', 0.25);
    fixture.detectChanges();
    const fill: HTMLElement = fixture.nativeElement.querySelector('.fill');
    expect([fill.style.transform, fill.style.color]).toEqual(['scaleX(0.25)', '']);

    fixture.componentRef.setInput('severity', 'critical');
    fixture.detectChanges();
    expect(fill.style.color).toBe('var(--color-status-critical)');
  });
});
