import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { LucideMoon, LucideSun } from '@lucide/angular';
import { toProblem } from '../core/api';
import { Session } from '../core/session';
import { Theme } from '../core/theme';
import { ENTRANCE_RIG, ENTRANCE_RIG_NARROW, GRAPHITE, INK, STATIONS, TITANIUM, station } from '../engine/ledger';
import { ModelStage } from '../engine/model-stage';
import { Wordmark } from '../ui/wordmark';

const ENTERED = 'aerotrace.entered';
function entered(): boolean {
  try {
    return sessionStorage.getItem(ENTERED) !== null;
  } catch {
    return false;
  }
}

/**
 * The product entrance. The assembly is a construction drawing across the whole screen; a lens that follows the pointer
 * shows the same object, from the same camera, as rendered metal. The form is the real sign-in: nothing here is a demo
 * of signing in.
 */
@Component({
  selector: 'app-sign-in',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideMoon, LucideSun, ModelStage, ReactiveFormsModule, RouterLink, Wordmark],
  templateUrl: './sign-in.html',
  styleUrl: './sign-in.css',
})
export class SignIn {
  readonly next = input<string>();
  /** Set by the session check when the server ended the session while the person was working. */
  readonly expired = input<string>();
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  protected readonly theme = inject(Theme);
  private readonly stage = viewChild<ModelStage>('stage');
  protected readonly finePointer = matchMedia('(pointer: fine)').matches;
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly narrowQuery = matchMedia('(max-width: 860px)');
  protected readonly narrow = signal(this.narrowQuery.matches);
  protected readonly stations = STATIONS;
  protected readonly palette = computed(() => (this.theme.name() === 'dark' ? GRAPHITE : TITANIUM));
  protected readonly ink = computed(() => INK[this.theme.name()]);
  /** the window's width over its height: the composition is drawn for 1.9 and wider */
  private readonly aspect = signal(innerWidth / Math.max(1, innerHeight));
  protected readonly rig = computed(() => {
    if (this.narrow()) return ENTRANCE_RIG_NARROW;
    // the model's size follows the window's height: in a squarer window it would reach into the headline, so the
    // camera steps back until it takes the same share of the width as at 1.9
    const back = Math.max(1, 1.9 / this.aspect());
    return back === 1 ? ENTRANCE_RIG : { ...ENTRANCE_RIG, distance: ENTRANCE_RIG.distance * back };
  });
  /** the keyboard and touch alternative to the lens: the whole assembly as rendered metal */
  protected readonly rendered = signal(false);
  protected readonly aimed = signal<string | null>(null);
  protected readonly aimedName = computed(() => {
    const key = this.aimed();
    return key && STATIONS[key] ? { station: station(key), name: STATIONS[key] } : null;
  });
  protected readonly leaving = signal(false);
  /** the entrance plays once per browser session, never with reduced motion */
  protected readonly enter = !this.reducedMotion && !entered();
  protected readonly busy = signal(false);
  protected readonly reveal = signal(false);
  protected readonly message = signal<string | null>(null);
  protected readonly form = new FormGroup({
    username: new FormControl('', { nonNullable: true, validators: Validators.required }),
    password: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });

  constructor() {
    try {
      sessionStorage.setItem(ENTERED, '1');
    } catch {
      // storage can be blocked; the entrance then plays each time
    }
    const follow = (e: MediaQueryListEvent) => this.narrow.set(e.matches);
    this.narrowQuery.addEventListener('change', follow);
    // rounded, so a window being dragged moves the camera in steps of a hundredth, not on every pixel
    const resized = () => this.aspect.set(Math.round((innerWidth / Math.max(1, innerHeight)) * 100) / 100);
    addEventListener('resize', resized, { passive: true });
    inject(DestroyRef).onDestroy(() => {
      this.narrowQuery.removeEventListener('change', follow);
      removeEventListener('resize', resized);
    });
  }

  protected async submit(): Promise<void> {
    if (this.busy()) return;
    if (this.form.invalid) {
      this.message.set('Enter your user name and password.');
      return;
    }
    this.busy.set(true);
    this.message.set(null);
    try {
      const { username, password } = this.form.getRawValue();
      await this.session.signIn(username.trim(), password);
      // the metal takes the screen, then the workspace opens
      if (!this.reducedMotion && !this.rendered()) {
        this.leaving.set(true);
        // the next page never waits on a frame: a reveal that the browser does not draw ends after its time
        await Promise.race([this.stage()?.revealAll(440), new Promise((done) => setTimeout(done, 700))]);
      }
      const next = this.next();
      await this.router.navigateByUrl(next?.startsWith('/') && !next.startsWith('//') ? next : '/');
    } catch (error) {
      const refused = error instanceof HttpErrorResponse && error.status === 401;
      // 429 carries the server's own wait time in its detail
      this.message.set(refused ? 'User name or password is wrong.' : toProblem(error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
