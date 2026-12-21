import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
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
  template: `
    <table>
      <caption>
        Likelihood (rows) and impact (columns). Number of risks that are not closed.
      </caption>
      <thead>
        <tr>
          <td></td>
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
                  <b>{{ c.count }}</b>
                  <span class="sr">{{ c.count === 1 ? 'risk' : 'risks' }}, level {{ label[c.level] }}</span>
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
    tbody th {
      width: 34%;
      text-align: left;
    }
    td {
      height: 34px;
      text-align: center;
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
