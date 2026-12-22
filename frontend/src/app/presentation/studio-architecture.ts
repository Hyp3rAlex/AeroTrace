import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RELEASE_RUN } from './facts';

interface Box {
  name: string;
  detail: string;
}

/** As built: three containers, and the hosted pipeline whose report an administrator imports. */
const RUNTIME: Box[] = [
  { name: 'Browser', detail: 'Angular 22 application with signals; the 3D model is drawn with Three.js from code' },
  { name: 'Web container', detail: 'nginx serves the application and passes /api/ to the API' },
  { name: 'API container', detail: 'Spring Boot 4 on Java 21: the rules, session sign-in and one audit event per change' },
  { name: 'Database container', detail: 'PostgreSQL 17, schema changed only by Flyway migrations' },
];
const EVIDENCE: Box[] = [
  { name: 'GitHub Actions', detail: 'backend, frontend and end-to-end tests, coverage gate, container images' },
  { name: 'Evidence file', detail: 'one JSON file per run, made from the real reports' },
  { name: 'Import', detail: 'an administrator sends it to a local instance; the API recounts it and stores it, never to be changed' },
];

@Component({
  selector: 'app-studio-architecture',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section id="architecture" tabindex="-1" aria-labelledby="arch-h">
      <h2 id="arch-h">How it is built</h2>
      <p class="intro">A small, conventional stack, chosen to be read and checked. Each arrow is a real connection.</p>
      <h3>Running</h3>
      <ol class="flow" aria-label="Request path">
        @for (b of runtime; track b.name) {
          <li>
            <strong>{{ b.name }}</strong><span>{{ b.detail }}</span>
          </li>
        }
      </ol>
      <h3>Evidence</h3>
      <ol class="flow" aria-label="Evidence path">
        @for (b of evidence; track b.name) {
          <li>
            <strong>{{ b.name }}</strong><span>{{ b.detail }}</span>
          </li>
        }
        <li class="end"><strong>API container</strong><span>shown in the Verification Center</span></li>
      </ol>
      <p class="small">
        Decisions are recorded as architecture decision records in the repository, among them why the 3D model is generated in code and why
        evidence is imported rather than created in the application.
      </p>
    </section>

    <footer aria-labelledby="end-h">
      <h2 id="end-h">See it working</h2>
      <p>The application runs locally with Docker Compose and four demo accounts. It never connects to a real system.</p>
      <p class="actions"><a class="cta" routerLink="/assets">Open AeroTrace</a><a href="/studio#overview">Back to the top</a></p>
      <p class="small">
        Independent portfolio demonstrator. All inspection records are synthetic, the display model is original and illustrative, and
        nothing here is for operational use or claims any certification. Figures as of {{ release }}. The source is in a private repository.
      </p>
      <p class="small">
        Typefaces Geist and IBM Plex Mono (SIL Open Font License), 3D with Three.js (MIT), motion with GSAP (GreenSock standard licence).
        Full list in THIRD_PARTY_NOTICES.md.
      </p>
    </footer>
  `,
  styles: `
    section,
    footer {
      scroll-margin-top: 57px;
      display: grid;
      gap: 16px;
      padding: 72px var(--gut);
      border-top: 1px solid var(--studio-3);
    }
    h2 {
      font-size: clamp(26px, 2.6vw, 36px);
      letter-spacing: -0.02em;
      font-weight: 600;
    }
    h3 {
      margin-top: 8px;
      font: 500 12px var(--font-mono);
      color: #9db8f2;
    }
    p {
      max-width: 64ch;
      color: var(--studio-ink-2);
    }
    .flow {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 1fr);
      gap: 28px;
    }
    .flow li {
      position: relative;
      display: grid;
      align-content: start;
      gap: 4px;
      padding: 14px 16px;
      border: 1px solid var(--studio-3);
      border-radius: var(--r-panel);
      background: var(--studio-2);
      font-size: 13px;
      color: var(--studio-ink-2);
    }
    .flow li + li::before {
      content: '';
      position: absolute;
      top: 50%;
      left: -26px;
      width: 22px;
      border-top: 1.5px solid #9db8f2;
    }
    .flow li + li::after {
      content: '';
      position: absolute;
      top: calc(50% - 4px);
      left: -9px;
      border: 4.5px solid transparent;
      border-left-color: #9db8f2;
    }
    .flow strong {
      color: var(--studio-ink);
      font-size: 14px;
    }
    .flow .end {
      border-style: dashed;
    }
    .small {
      font-size: 12.5px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 18px;
    }
    a {
      color: #9db8f2;
    }
    .cta {
      padding: 8px 14px;
      border-radius: var(--r-ctl);
      background: var(--aero);
      color: #fff;
      font-weight: 550;
      text-decoration: none;
    }
    @media (max-width: 820px) {
      .flow {
        grid-auto-flow: row;
        gap: 22px;
      }
      .flow li + li::before {
        top: -20px;
        left: 24px;
        width: 0;
        height: 16px;
        border-top: 0;
        border-left: 1.5px solid #9db8f2;
      }
      .flow li + li::after {
        top: -9px;
        left: 20px;
        border-left-color: transparent;
        border-top-color: #9db8f2;
      }
    }
  `,
})
export class StudioArchitecture {
  protected readonly runtime = RUNTIME;
  protected readonly evidence = EVIDENCE;
  protected readonly release = RELEASE_RUN.release;
}
