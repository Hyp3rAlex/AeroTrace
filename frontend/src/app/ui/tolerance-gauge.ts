import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export interface GaugeGeometry {
  bandStart: number;
  bandEnd: number;
  marker: number;
  inside: boolean;
}

/** Positions in percent. The scale always contains both limits and the measured value. */
export function gaugeGeometry(value: number, min: number | null, max: number | null): GaugeGeometry {
  const low = min ?? 0;
  const high = max ?? Math.max(low * 2, value, 1);
  const span = high - low || Math.abs(high) || 1;
  const from = Math.min(min === null ? low : low - span * 0.35, value - span * 0.1);
  const start = min === null ? Math.max(from, 0) : from;
  const end = Math.max(high + span * 0.35, value + span * 0.1);
  const pct = (v: number) => ((v - start) / (end - start)) * 100;
  return {
    bandStart: min === null ? 0 : pct(low),
    bandEnd: max === null ? 100 : pct(high),
    marker: pct(value),
    inside: (min === null || value >= min) && (max === null || value <= max),
  };
}

/** Distance to the nearest limit in words, with the precision of the given numbers. */
export function marginText(value: number, min: number | null, max: number | null, unit: string | null): string | null {
  const digits = Math.max(...[value, min, max].map((n) => (n === null ? 0 : (String(n).split('.')[1]?.length ?? 0))));
  const amount = (n: number) => `${n.toFixed(digits)}${unit ? ' ' + unit : ''}`;
  if (max !== null && value > max) return `${amount(value - max)} above the maximum`;
  if (min !== null && value < min) return `${amount(min - value)} below the minimum`;
  const toMax = max === null ? Infinity : max - value;
  const toMin = min === null ? Infinity : value - min;
  if (toMax === Infinity && toMin === Infinity) return null;
  if (Math.min(toMax, toMin) === 0) return `exactly at the ${toMax === 0 ? 'maximum' : 'minimum'}`;
  return toMax <= toMin ? `${amount(toMax)} below the maximum` : `${amount(toMin)} above the minimum`;
}

/** Shows a measured value against its acceptance limits. */
@Component({
  selector: 'app-tolerance-gauge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="scale" role="img" [attr.aria-label]="description()">
      <div class="band" [style.left.%]="g().bandStart" [style.width.%]="g().bandEnd - g().bandStart"></div>
      <div class="marker" [class.outside]="!g().inside" [style.left.%]="g().marker">
        <span [class.flip]="g().marker > 70">{{ value() }} {{ unit() }}</span>
      </div>
      @if (min() !== null) {
        <small [style.left.%]="g().bandStart">{{ min() }}</small>
      }
      @if (max() !== null) {
        <small [style.left.%]="g().bandEnd">{{ max() }}</small>
      }
    </div>
  `,
  styles: `
    .scale {
      position: relative;
      height: 54px;
      font-family: var(--font-mono);
      font-size: 12px;
    }
    .scale::before {
      content: '';
      position: absolute;
      inset: 29px 0 auto;
      height: 1px;
      background: var(--line-strong);
    }
    .band {
      position: absolute;
      top: 25px;
      height: 9px;
      background: color-mix(in srgb, var(--ok) 26%, transparent);
      border-inline: 2px solid var(--ok);
    }
    .marker {
      position: absolute;
      top: 18px;
      width: 2px;
      height: 20px;
      background: var(--ink);
      translate: -1px;
    }
    .marker.outside {
      background: var(--bad);
      color: var(--bad);
    }
    .marker span {
      position: absolute;
      bottom: 100%;
      left: 0;
      font-weight: 500;
      white-space: nowrap;
    }
    .marker span.flip {
      left: auto;
      right: 0;
    }
    small {
      position: absolute;
      top: 37px;
      translate: -50%;
      color: var(--ink-2);
      font-size: 11.5px;
    }
  `,
})
export class ToleranceGauge {
  readonly value = input.required<number>();
  readonly min = input<number | null>(null);
  readonly max = input<number | null>(null);
  readonly unit = input<string | null>(null);
  protected readonly g = computed(() => gaugeGeometry(this.value(), this.min(), this.max()));
  protected readonly description = computed(() => {
    const limits = [this.min() !== null ? `minimum ${this.min()}` : '', this.max() !== null ? `maximum ${this.max()}` : ''];
    return `Measured ${this.value()} ${this.unit() ?? ''}, ${this.g().inside ? 'within' : 'outside'} limits: ${limits.filter(Boolean).join(', ')}`;
  });
}
