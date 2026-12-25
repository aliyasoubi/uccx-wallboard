import { TestBed } from '@angular/core/testing';
import { SparklineComponent, SparklinePoint } from './sparkline.component';

describe('SparklineComponent', () => {
  const draw = (points: SparklinePoint[], smallestRange = 1) => {
    const fixture = TestBed.createComponent(SparklineComponent);
    fixture.componentRef.setInput('points', points);
    fixture.componentRef.setInput('smallestRange', smallestRange);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    const path = element.querySelector('.stroke')!.getAttribute('d')!;
    return {
      line: [...path.matchAll(/([\d.]+),([\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]),
      end: element.querySelector<HTMLElement>('.end')!.style.top,
    };
  };

  it('goes from the oldest on the left to the latest on the right, by time', () => {
    const { line } = draw([
      { at: 0, value: 10 },
      { at: 30, value: 0 },
      { at: 100, value: 5 },
    ]);
    expect(line).toEqual([
      [0, 0],
      [30, 24],
      [100, 12],
    ]);
  });

  it('ends in a dot at the height of the latest value', () => {
    const points = [
      { at: 0, value: 0 },
      { at: 1, value: 10 },
    ];
    expect(draw(points).end).toBe('0%');
    expect(draw(points.reverse().map((point, at) => ({ ...point, at }))).end).toBe('100%');
  });

  // Between 94.5 and 94.6 percent nothing has happened.
  it('stays flat for a small change', () => {
    const { line } = draw(
      [
        { at: 0, value: 94.5 },
        { at: 1, value: 94.6 },
      ],
      5,
    );
    const [[, first], [, last]] = line;
    expect(first - last).toBeLessThan(1);
    expect(first).toBeCloseTo(12, 0);
  });

  it('draws nothing that is broken for a single point or none', () => {
    expect(draw([{ at: 5, value: 1 }]).line).toEqual([[100, 12]]);
    expect(draw([]).line).toEqual([]);
  });
});
