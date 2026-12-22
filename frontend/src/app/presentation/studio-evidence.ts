import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { percent, ratioText } from '../core/labels';
import { EXPERIMENT, RELEASE_RUN } from './facts';

/** Recorded runs only: the release run and the controlled regression experiment, each with its commit and run. */
@Component({
  selector: 'app-studio-evidence',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink],
  template: `
    <section id="verification" tabindex="-1" data-trace="Evidence" aria-labelledby="evidence-h" [class.seen]="seen()">
      <h2 id="evidence-h">Evidence, not claims</h2>
      <p class="intro">
        The hosted pipeline runs every check on each pull request and on main, and its report is imported by an administrator as a run that
        is never changed. These are the figures of the run on the commit tagged {{ run.release }}.
      </p>
      <p class="meta">
        Commit <span class="ref">{{ run.commit }}</span>, GitHub Actions run <span class="ref">{{ run.run }}</span>, executed
        {{ run.executedAt | date: 'd MMM y, HH:mm' : 'UTC' }} UTC. The repository is private.
      </p>
      <ol class="pipe" aria-label="Stages of the release run">
        @for (s of run.stages; track s; let i = $index) {
          <li [style.--i]="i">
            <span>{{ s }}</span><small>Passed</small>
          </li>
        }
        <li class="idle"><span>Release</span><small>Not recorded by CI: tags are made by hand</small></li>
      </ol>
      <div class="pair">
        <div>
          <h3>{{ total }} tests, {{ run.failed }} failed</h3>
          @for (t of run.tests; track t.label) {
            <p class="row">
              <span>{{ t.label }}</span><b class="bar" aria-hidden="true"><i [style.width.%]="(t.passed / total) * 100"></i></b
              ><span class="num">{{ t.passed }} passed</span>
            </p>
          }
        </div>
        <div>
          <h3>Backend coverage, gate marked</h3>
          @for (c of run.coverage; track c.label) {
            <p class="row">
              <span>{{ c.label }}</span><b class="bar" aria-hidden="true"
                ><i class="cov" [style.width.%]="(c.covered / c.total) * 100"></i><em [style.left.%]="c.gate * 100"></em></b
              ><span class="num">{{ share(c.covered, c.total) }}, {{ c.covered }} of {{ c.total }}, gate {{ ratio(c.gate) }}</span>
            </p>
          }
          <p class="small">Coverage counts what the tests ran, not whether the software is right.</p>
        </div>
      </div>

      <div class="experiment">
        <h3>A defect introduced on purpose</h3>
        <p>
          In draft pull request {{ x.pullRequest }}, closed without merging, {{ x.defect.toLowerCase() }} The checks stopped it, and main
          never held the defect.
        </p>
        <div class="runs">
          <div class="bad">
            <p>
              <span class="ref">{{ x.failed.commit }}</span> run <span class="ref">{{ x.failed.run }}</span>
            </p>
            <p><b>Failed</b>: {{ x.failed.failures }} of {{ x.failed.tests }} tests</p>
            <p class="small">
              <span class="ref">{{ x.failed.test }}</span>, {{ x.failed.message }}
            </p>
            <p class="small">
              After the failure: {{ x.failed.skipped.join(' and ').toLowerCase() }} skipped,
              {{ x.failed.notRun.join(' and ').toLowerCase() }} not run. Neither counts as failed.
            </p>
          </div>
          <div class="ok">
            <p>
              <span class="ref">{{ x.fixed.commit }}</span> run <span class="ref">{{ x.fixed.run }}</span>
            </p>
            <p><b>Passed</b>: {{ x.fixed.tests }} tests, {{ x.fixed.failures }} failed</p>
            <p class="small">The commit that restored the inclusive limit.</p>
          </div>
        </div>
        <a routerLink="/verification">Open the Verification Center</a>
      </div>
    </section>
  `,
  styleUrl: './studio-evidence.css',
})
export class StudioEvidence {
  protected readonly run = RELEASE_RUN;
  protected readonly x = EXPERIMENT;
  protected readonly total = RELEASE_RUN.tests.reduce((sum, t) => sum + t.passed, 0);
  protected readonly share = percent;
  protected readonly ratio = ratioText;
  /** The pipeline draws its connector once, when the section is first seen. */
  protected readonly seen = signal(false);

  constructor() {
    const host = inject(ElementRef<HTMLElement>);
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const watch = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          this.seen.set(true);
          watch.disconnect();
        },
        { threshold: 0.25 },
      );
      watch.observe(host.nativeElement);
      destroy.onDestroy(() => watch.disconnect());
    });
  }
}
