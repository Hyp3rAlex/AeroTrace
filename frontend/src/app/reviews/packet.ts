import { DatePipe } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { FINDING_STATUS, REVIEW_STATE, SEVERITY } from '../core/labels';
import { Inspection, Packet } from '../core/models';
import { LoadError } from '../ui/load-error';
import { marginText } from '../ui/tolerance-gauge';
import { Wordmark } from '../ui/wordmark';

/** A finding with its whole chain, laid out for A4. "Print" in the browser also saves it as PDF. */
@Component({
  selector: 'app-packet-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, LoadError, RouterLink, Wordmark],
  templateUrl: './packet.html',
  styleUrl: './packet.css',
})
export class PacketPage {
  readonly ref = input.required<string>();
  protected readonly packet = httpResource<Packet>(() => `/api/findings/${encodeURIComponent(this.ref())}/packet`);
  protected readonly severity = SEVERITY;
  protected readonly status = FINDING_STATUS;
  protected readonly reviewState = REVIEW_STATE;

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.ref()} review packet, AeroTrace`)); // becomes the name of the PDF file
  }

  protected measured(i: Inspection, p: Packet): string {
    if (i.measuredValue === null) return 'checked by observation, no measured value';
    const r = p.finding.requirement;
    return `${i.measuredValue} ${i.unit ?? ''}, ${marginText(i.measuredValue, r.minValue, r.maxValue, i.unit) ?? 'no limits'}`;
  }
  protected print(): void {
    window.print();
  }
}
