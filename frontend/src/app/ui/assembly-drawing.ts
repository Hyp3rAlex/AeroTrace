import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Original line drawing: front view of the illustrative display assembly, with an optional leader-line callout and a
 * gauge. Used on the sign-in page and as the presentation page's picture before, or instead of, the 3D model.
 */
@Component({
  selector: 'app-assembly-drawing',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 540 300" role="img" aria-label="Line drawing of the illustrative display assembly">
      <g class="centre">
        <path d="M150 20v260M20 150h260" />
      </g>
      <g class="part">
        <circle cx="150" cy="150" r="120" />
        <circle cx="150" cy="150" r="104" />
        <circle cx="150" cy="150" r="30" />
        <circle cx="150" cy="150" r="12" />
        @for (a of blades; track a) {
          <path [attr.d]="blade(a)" />
        }
      </g>
      @if (annotated()) {
        <g class="callout">
          <circle cx="214" cy="96" r="5" />
          <path d="M214 96 268 52h120" />
          <text x="272" y="44">Selected part</text>
          <text x="272" y="70" class="small">Requirement, inspection, evidence</text>
        </g>
        <g class="gauge">
          <path d="M272 226h120" class="track" />
          <path d="M296 226h66" class="band" />
          <path d="M296 218v16M362 218v16" />
          <path d="M338 210v32" class="mark" />
          <text x="272" y="258" class="small">Measured value against its limits</text>
        </g>
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      height: auto;
      fill: none;
      stroke-linecap: round;
    }
    .centre path {
      stroke: var(--line-strong);
      stroke-dasharray: 14 4 2 4;
    }
    .part {
      stroke: var(--ink-2);
      stroke-width: 1.2;
    }
    .callout circle {
      fill: var(--marker);
      stroke: none;
    }
    .callout path {
      stroke: var(--aero-line);
      stroke-width: 1.2;
    }
    text {
      fill: var(--ink);
      stroke: none;
      font-size: 13px;
      font-weight: 500;
    }
    text.small {
      fill: var(--ink-2);
      font-size: 11px;
      font-weight: 400;
    }
    .gauge path {
      stroke: var(--ink-2);
      stroke-width: 1.2;
    }
    .gauge .track {
      stroke: var(--line-strong);
      stroke-width: 4;
    }
    .gauge .band {
      stroke: var(--ok);
      stroke-width: 4;
    }
    .gauge .mark {
      stroke: var(--ink);
      stroke-width: 2;
    }
  `,
})
export class AssemblyDrawing {
  /** With the callout and the gauge that explain a selected part. */
  readonly annotated = input(true);
  protected readonly blades = Array.from({ length: 18 }, (_, i) => i * 20);

  /** A swept blade between hub and casing, as a single quadratic curve. */
  protected blade(deg: number): string {
    const p = (r: number, d: number) => {
      const a = ((deg + d) * Math.PI) / 180;
      return `${(150 + r * Math.cos(a)).toFixed(1)} ${(150 + r * Math.sin(a)).toFixed(1)}`;
    };
    return `M${p(30, 0)}Q${p(70, 14)} ${p(104, 8)}`;
  }
}
