import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LucideCircleAlert, LucideCircleCheck, LucideCircleDashed, LucideSearchCheck, LucideTriangleAlert } from '@lucide/angular';
import { COMPONENT_STATUS, FINDING_STATUS, StatusView } from '../core/labels';
import { ComponentStatus, FindingStatus } from '../core/models';

/** Status as icon plus words. Colour is never the only signal. */
@Component({
  selector: 'app-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideCircleAlert, LucideCircleCheck, LucideCircleDashed, LucideSearchCheck, LucideTriangleAlert],
  template: `
    @switch (view().tone) {
      @case ('bad') {
        <svg lucideCircleAlert aria-hidden="true"></svg>
      }
      @case ('warn') {
        <svg lucideTriangleAlert aria-hidden="true"></svg>
      }
      @case ('info') {
        <svg lucideSearchCheck aria-hidden="true"></svg>
      }
      @case ('ok') {
        <svg lucideCircleCheck aria-hidden="true"></svg>
      }
      @default {
        <svg lucideCircleDashed aria-hidden="true"></svg>
      }
    }
    <span>{{ view().label }}</span>
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 13px;
      font-weight: 500;
      white-space: nowrap;
    }
    :host(.bad) {
      color: var(--bad);
    }
    :host(.warn) {
      color: var(--warn);
    }
    :host(.info) {
      color: var(--info);
    }
    :host(.ok) {
      color: var(--ok);
    }
    :host(.idle) {
      color: var(--idle);
    }
    svg {
      width: 15px;
      height: 15px;
    }
  `,
  host: { '[class]': 'view().tone' },
})
export class Status {
  readonly component = input<ComponentStatus>();
  readonly finding = input<FindingStatus>();
  readonly state = input<StatusView>();
  protected readonly view = computed<StatusView>(() => {
    const state = this.state();
    if (state) return state;
    const component = this.component();
    const finding = this.finding();
    if (component) return COMPONENT_STATUS[component];
    if (finding) return FINDING_STATUS[finding];
    return { label: 'Unknown', tone: 'idle' };
  });
}
