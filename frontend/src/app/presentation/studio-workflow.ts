import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

interface Step {
  name: string;
  text: string;
  link: string;
  label: string;
}

/** The record chain as the backend enforces it. Each step opens the real page, which asks for sign-in first. */
const STEPS: Step[] = [
  {
    name: 'Inspection',
    text: 'An engineer records a measurement. The server decides pass or fail from the requirement’s limits, and a recorded inspection is never edited.',
    link: '/assets',
    label: 'Assets',
  },
  {
    name: 'Finding',
    text: 'A failed inspection opens a finding with a severity, an owner and a due date.',
    link: '/findings',
    label: 'Findings',
  },
  {
    name: 'Corrective action',
    text: 'Actions say what is done about it. A finding goes to review only when its mandatory actions are done and a passing re-inspection of the same requirement is offered as evidence.',
    link: '/findings',
    label: 'Findings',
  },
  {
    name: 'Independent review',
    text: 'A reviewer who did not work on the finding approves it, or rejects it and can ask for a follow-up action.',
    link: '/reviews',
    label: 'Reviews',
  },
  {
    name: 'Audit and evidence',
    text: 'Every change writes an audit event in the same transaction. The whole chain prints as one review packet.',
    link: '/timeline',
    label: 'Timeline',
  },
];

@Component({
  selector: 'app-studio-workflow',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section id="workflow" tabindex="-1" data-trace="Finding and review" aria-labelledby="workflow-h">
      <h2 id="workflow-h">From requirement to review</h2>
      <p class="intro">Five records, each one written by a different step and kept as history. The rules live in the backend.</p>
      <ol>
        @for (s of steps; track s.name; let i = $index) {
          <li>
            <span class="n" aria-hidden="true">{{ i + 1 }}</span>
            <h3>{{ s.name }}</h3>
            <p>{{ s.text }}</p>
            <a [routerLink]="s.link">Open {{ s.label }}</a>
          </li>
        }
      </ol>
      <div class="plan">
        <h3>Planning around the findings</h3>
        <p>
          Work packages group corrective actions and risks. Risks are scored as likelihood times impact, a planning aid and not a safety
          assessment. Decisions are proposed by one person and accepted by another, and a replaced decision stays in the history.
        </p>
        <a routerLink="/planning">Open Planning</a>
      </div>
      <p class="note">The links open the application, which asks for one of the local demo accounts.</p>
    </section>
  `,
  styles: `
    section {
      scroll-margin-top: 57px;
      position: relative;
      display: grid;
      gap: 20px;
      padding: 96px var(--gut) 64px;
      border-top: 1px solid var(--line);
    }
    section::before {
      content: attr(data-trace);
      position: absolute;
      top: 64px;
      left: var(--gut);
      padding-left: 11px;
      border-left: 3px solid var(--marker);
      font: 500 12px var(--font-mono);
      color: var(--ink-2);
    }
    h2 {
      font-size: clamp(26px, 2.6vw, 36px);
      letter-spacing: -0.02em;
      font-weight: 600;
    }
    .intro,
    p {
      max-width: 60ch;
      color: var(--ink-2);
    }
    ol {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      border-top: 1px solid var(--line);
    }
    li {
      display: grid;
      align-content: start;
      gap: 8px;
      padding: 20px 20px 20px 0;
      border-right: 1px solid var(--line);
    }
    li + li {
      padding-left: 20px;
    }
    li:last-child {
      border-right: 0;
    }
    .n {
      font: 500 13px var(--font-mono);
      color: var(--ink-3);
    }
    h3 {
      font-size: 16px;
      font-weight: 600;
      color: var(--ink);
    }
    li p {
      font-size: 14px;
    }
    a {
      color: var(--ink);
      font-size: 14px;
      justify-self: start;
    }
    .plan {
      display: grid;
      gap: 8px;
      max-width: 720px;
      padding: 20px;
      border: 1px solid var(--line);
      border-radius: var(--r-panel);
      background: var(--surface);
    }
    .note {
      font-size: 12.5px;
    }
    @media (max-width: 700px) {
      li,
      li + li {
        padding: 16px 0;
        border-right: 0;
        border-bottom: 1px solid var(--line);
      }
    }
  `,
})
export class StudioWorkflow {
  protected readonly steps = STEPS;
}
