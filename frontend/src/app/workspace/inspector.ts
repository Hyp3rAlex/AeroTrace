import { DatePipe, formatDate } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { toProblem } from '../core/api';
import { EVIDENCE_CHECK, SEVERITY } from '../core/labels';
import { ComponentDetail, FindingSummary, Inspection, Requirement, RequirementCheck } from '../core/models';
import { Session } from '../core/session';
import { Forms } from '../ui/forms';
import { Status } from '../ui/status';
import { ToleranceGauge, marginText } from '../ui/tolerance-gauge';

/** The selected component: its findings first, then each requirement with its latest evidence. */
@Component({
  selector: 'app-inspector',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink, Status, ToleranceGauge],
  templateUrl: './inspector.html',
  styleUrl: './inspector.css',
})
export class Inspector {
  readonly detail = input.required<ComponentDetail>();
  readonly changed = output<void>();
  protected readonly session = inject(Session);
  private readonly forms = inject(Forms);
  private readonly router = inject(Router);
  protected readonly problem = signal<string | null>(null);
  protected readonly passed = EVIDENCE_CHECK.PASSED;
  protected readonly failed = EVIDENCE_CHECK.FAILED;

  protected numeric(r: Requirement): boolean {
    return r.minValue !== null || r.maxValue !== null;
  }
  protected margin(i: Inspection, r: Requirement): string | null {
    return i.measuredValue === null ? null : marginText(i.measuredValue, r.minValue, r.maxValue, i.unit);
  }

  protected async inspect(requirement: Requirement): Promise<void> {
    if (await this.forms.inspect(this.detail(), requirement)) this.changed.emit();
  }

  protected async raise(inspection: Inspection, requirement: Requirement): Promise<void> {
    this.problem.set(null);
    try {
      const finding = await this.forms.raiseFinding(inspection, requirement);
      if (finding) await this.router.navigate(['/findings', finding.ref]);
    } catch (error) {
      this.problem.set(toProblem(error).message);
    }
  }

  protected facts(f: FindingSummary): string {
    const due = f.status === 'RESOLVED' ? '' : `, due ${formatDate(f.dueDate, 'd MMM y', 'en')}${f.overdue ? ' (overdue)' : ''}`;
    return `${SEVERITY[f.severity]}, ${f.owner.displayName}${due}`;
  }

  /** Offer a finding only for a latest failure that no active finding covers yet. */
  protected needsFinding(check: RequirementCheck): boolean {
    return check.inspections[0]?.outcome === 'FAIL' && this.detail().findings.every((f) => f.status === 'RESOLVED');
  }
}
