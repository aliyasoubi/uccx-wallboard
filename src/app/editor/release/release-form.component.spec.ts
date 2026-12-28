import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DEFAULT_CONFIG } from '../../core/config/app-config';
import { ReleaseFormComponent } from './release-form.component';
import { ReleaseService } from './release.service';
import { NO_SERVER } from './server';

describe('ReleaseFormComponent', () => {
  let fixture: ComponentFixture<ReleaseFormComponent>;
  let make: jasmine.Spy;
  let saved: string[];
  const files = signal<string[]>([]);

  beforeEach(() => {
    files.set(['index.html']);
    make = jasmine.createSpy().and.resolveTo({ name: 'x.zip', content: new Uint8Array(1) });
    saved = [];
    spyOn(URL, 'createObjectURL').and.returnValue('blob:test');
    spyOn(HTMLAnchorElement.prototype, 'click').and.callFake(function (this: HTMLAnchorElement) {
      saved.push(this.download);
    });
    TestBed.configureTestingModule({
      providers: [{ provide: ReleaseService, useValue: { files, make } }],
    });
    fixture = TestBed.createComponent(ReleaseFormComponent);
    fixture.componentRef.setInput('company', { name: 'dotone', server: NO_SERVER });
    fixture.componentRef.setInput('config', DEFAULT_CONFIG);
    fixture.componentRef.setInput('file', '{}');
    fixture.detectChanges();
  });

  const element = <T extends HTMLElement>(selector: string): T | null =>
    fixture.nativeElement.querySelector(selector);
  const text = () => fixture.nativeElement.textContent as string;
  const button = () => element<HTMLButtonElement>('button')!;
  const enter = (selector: string, value: string) => {
    const input = element<HTMLInputElement>(selector)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const press = async () => {
    button().click();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  it('makes the release of a company, and says what comes next', async () => {
    const made = jasmine.createSpy();
    fixture.componentInstance.made.subscribe(made);
    enter('.backend input', ' http://10.0.0.5/api ');
    enter('.domain input', 'wallboard.example.com');
    await press();
    const server = { backend: 'http://10.0.0.5/api', domain: 'wallboard.example.com' };
    expect(make).toHaveBeenCalledOnceWith({ name: 'dotone', server }, DEFAULT_CONFIG, '{}');
    expect(saved).toEqual(['x.zip']);
    expect(made).toHaveBeenCalledTimes(1);
    expect(text()).toContain('INSTALL.txt');

    enter('.name input', 'acme');
    expect(text()).not.toContain('INSTALL.txt');
  });

  it('says how to go on where there is no finished website', async () => {
    files.set([]);
    fixture.detectChanges();
    expect(button().textContent).toContain('Download company folder');
    await press();
    expect(text()).toContain('npm run release -- dotone');
  });

  it('needs a name that can be in an address', () => {
    enter('.name input', '');
    expect(button().disabled).toBeTrue();
    expect(element('.problem')).toBeNull();
    enter('.name input', 'dot.one');
    expect(button().disabled).toBeTrue();
    expect(text()).toContain('Use only letters');
    enter('.name input', 'dot-one');
    expect(button().disabled).toBeFalse();
  });

  it('waits until every mistake is corrected', () => {
    enter('.backend input', '10.0.0.5');
    expect(button().disabled).toBeTrue();
    expect(text()).toContain('backend has to be like http://10.0.0.5:8080/api');

    // The board asks this one itself, so there is nothing for the web server to know.
    const config = { ...DEFAULT_CONFIG, apiBaseUrl: 'https://api.example.com' };
    fixture.componentRef.setInput('config', config);
    fixture.detectChanges();
    expect(element('.backend')).toBeNull();
    expect(button().disabled).toBeFalse();

    fixture.componentRef.setInput('blocked', true);
    fixture.detectChanges();
    expect(button().disabled).toBeTrue();
  });

  it('says why there is no file', async () => {
    make.and.rejectWith(new Error('main.js could not be read (404)'));
    await press();
    expect(saved).toEqual([]);
    expect(text()).toContain('main.js could not be read (404)');
    expect(text()).not.toContain('INSTALL.txt');
    expect(button().disabled).toBeFalse();
  });
});
