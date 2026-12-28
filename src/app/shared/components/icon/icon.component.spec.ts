import { TestBed } from '@angular/core/testing';
import { IconComponent } from './icon.component';

describe('IconComponent', () => {
  const show = (inputs: { name: string; label?: string }) => {
    const fixture = TestBed.createComponent(IconComponent);
    for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('is only decoration beside a text', () => {
    const icon = show({ name: 'ti-users' });
    expect([...icon.classList]).toEqual(jasmine.arrayWithExactContents(['ti', 'ti-users']));
    expect(icon.getAttribute('aria-hidden')).toBe('true');
    expect(icon.getAttribute('role')).toBeNull();
  });

  it('is read out when it says something by itself', () => {
    const icon = show({ name: 'ti-alert-triangle', label: 'Warning' });
    expect(icon.getAttribute('role')).toBe('img');
    expect(icon.getAttribute('aria-label')).toBe('Warning');
    expect(icon.getAttribute('aria-hidden')).toBeNull();
  });
});
