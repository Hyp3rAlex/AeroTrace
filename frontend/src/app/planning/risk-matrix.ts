import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IMPACT, LIKELIHOOD, RISK_LEVEL } from '../core/labels';
import { RiskCell, RiskLevel } from '../core/models';

/** Same limits as `PlanningRules.level` in the backend. Only used to colour the empty scale, never to rate a record. */
export function levelOf(likelihood: number, impact: number): RiskLevel {
  const score = likelihood * impact;
  return score >= 15 ? 'HIGH' : score >= 6 ? 'MEDIUM' : 'LOW';
}

/** Risks that are not closed, by likelihood and impact. A real table, so it can be read without seeing the colours. */
@Component({
  selector: 'app-risk-matrix',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <table>
      <caption>
        Likelihood (rows) and impact (columns). Number of risks that are not closed; select a number to list them.
      </caption>
      <thead>
        <tr>
          <td></td>
          <th scope="colgroup" colspan="5" class="axis">Impact, from negligible to severe</th>
        </tr>
        <tr>
          <th scope="col" class="axis rows">Likelihood</th>
          @for (i of scale; track i) {
            <th scope="col" [title]="impact[i - 1]">{{ i }}</th>
          }
        </tr>
      </thead>
      <tbody>
        @for (row of rows(); track row.likelihood) {
          <tr>
            <th scope="row">
              {{ row.likelihood }} <span>{{ likelihood[row.likelihood - 1] }}</span>
            </th>
            @for (c of row.cells; track c.impact) {
              <td [class]="c.level" [class.some]="c.count > 0">
                @if (c.count) {
                  <a routerLink="/planning/risks" [queryParams]="{ likelihood: row.likelihood, impact: c.impact, active: 'true' }">
                    <b>{{ c.count }}</b>
                    <small aria-hidden="true">{{ label[c.level] }}</small>
                    <span class="sr"
                      >{{ c.count === 1 ? 'risk' : 'risks' }} with likelihood {{ row.likelihood }} and impact {{ c.impact }}, level
                      {{ label[c.level] }}</span
                    >
                  </a>
                }
              </td>
            }
          </tr>
        }
      </tbody>
    </table>
  `,
  styles: `
    table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 2px;
      table-layout: fixed;
    }
    caption {
      caption-side: bottom;
      padding-top: 8px;
      text-align: left;
      font-size: 12.5px;
      color: var(--ink-2);
    }
    th {
      font-size: 12.5px;
      font-weight: 500;
      color: var(--ink-2);
    }
    thead td,
    thead .rows,
    tbody th {
      width: 34%;
      text-align: left;
    }
    td {
      height: 44px;
      text-align: center;
      border-radius: 4px;
      line-height: 1.1;
    }
    .axis {
      text-align: left;
      font-size: 12px;
      font-weight: 500;
      color: var(--ink-3);
      padding-bottom: 2px;
    }
    td a {
      display: grid;
      place-content: center;
      height: 100%;
      min-height: 44px;
      color: var(--ink);
      text-decoration: none;
      border-radius: 4px;
    }
    td a:hover {
      box-shadow: inset 0 0 0 2px var(--aero);
    }
    small {
      display: block;
      font-size: 11px;
      color: var(--ink-2);
    }
    .LOW {
      background: color-mix(in srgb, var(--ok) 14%, var(--surface));
    }
    .MEDIUM {
      background: color-mix(in srgb, var(--warn) 18%, var(--surface));
    }
    .HIGH {
      background: color-mix(in srgb, var(--bad) 20%, var(--surface));
    }
    .some {
      outline: 2px solid var(--ink);
      outline-offset: -2px;
    }
    b {
      font-size: 15px;
      font-weight: 600;
    }
    .sr {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    tbody tr {
      position: relative;
    }
  `,
})
export class RiskMatrix {
  readonly cells = input.required<RiskCell[]>();
  protected readonly scale = [1, 2, 3, 4, 5];
  protected readonly likelihood = LIKELIHOOD;
  protected readonly impact = IMPACT;
  protected readonly label = RISK_LEVEL;
  protected readonly rows = computed(() =>
    [5, 4, 3, 2, 1].map((likelihood) => ({
      likelihood,
      cells: this.scale.map((impact) => ({
        impact,
        level: levelOf(likelihood, impact),
        count: this.cells().find((c) => c.likelihood === likelihood && c.impact === impact)?.count ?? 0,
      })),
    })),
  );
}
