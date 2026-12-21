import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { IMPACT, LIKELIHOOD, RISK_STATUS, WORK_PACKAGE_STATUS, isoDate } from '../core/labels';
import { Decision, LinkedAction, Page, ReviewSummary, Risk, TraceMatrix, WorkPackage, WorkPackageDetail } from '../core/models';
import { FieldSpec } from '../ui/form-dialog';
import { Forms, Values } from '../ui/forms';

const API = '/api/planning';
const text = (v: Values, key: string): string | null => String(v[key] ?? '').trim() || null;
const num = (v: Values, key: string): number | null => (v[key] === '' || v[key] === null ? null : Number(v[key]));
const scale = (words: string[]) => words.map((w, i) => ({ value: String(i + 1), label: `${i + 1} ${w}` }));

/** Forms for work packages, risks and decisions. Each resolves to the saved record, or undefined when cancelled. */
@Injectable({ providedIn: 'root' })
export class PlanningForms {
  private readonly forms = inject(Forms);
  private readonly http = inject(HttpClient);

  async workPackage(current?: WorkPackageDetail): Promise<WorkPackageDetail | undefined> {
    const w = current?.workPackage;
    const linkable = await firstValueFrom(
      this.http.get<LinkedAction[]>(`${API}/linkable-actions`, { params: w ? { workPackage: w.ref } : {} }),
    );
    const statuses = w ? (['PLANNED', 'ACTIVE', 'DONE', 'CANCELLED'] as const) : (['PLANNED', 'ACTIVE'] as const);
    return this.forms.open<WorkPackageDetail>({
      title: w ? `Edit ${w.ref}` : 'New work package',
      submitLabel: w ? 'Save changes' : 'Create work package',
      fields: [
        { key: 'title', label: 'Title', type: 'text', value: w?.title, maxLength: 160 },
        { key: 'scope', label: 'Scope', type: 'textarea', value: w?.scope, maxLength: 2000 },
        { key: 'deliverable', label: 'Deliverable', type: 'textarea', value: w?.deliverable, maxLength: 1000 },
        await this.forms.ownerField(w?.owner.username),
        this.due(w?.dueDate),
        {
          key: 'status',
          label: 'Status',
          type: 'select',
          value: w?.status ?? 'PLANNED',
          options: statuses.map((value) => ({ value, label: WORK_PACKAGE_STATUS[value].label })),
          hint: 'Done needs all linked actions finished and a treatment for every linked risk.',
        },
        {
          key: 'actions',
          label: 'Corrective actions',
          type: 'checklist',
          value: current?.actions.map((a) => a.ref) ?? [],
          options: linkable.map((a) => ({ value: a.ref, label: `${a.ref} ${a.description}` })),
        },
      ],
      submit: (v) => {
        const body = { ...v, version: w?.version ?? null };
        return w
          ? this.http.put<WorkPackageDetail>(`${API}/work-packages/${w.ref}`, body)
          : this.http.post<WorkPackageDetail>(`${API}/work-packages`, body);
      },
    });
  }

  async risk(r?: Risk): Promise<Risk | undefined> {
    return this.forms.open<Risk>({
      title: r ? `Edit ${r.ref}` : 'New risk',
      intro: 'The score is likelihood times impact: up to 5 low, 6 to 12 medium, from 15 high.',
      submitLabel: r ? 'Save changes' : 'Record risk',
      fields: [
        { key: 'title', label: 'Title', type: 'text', value: r?.title, maxLength: 160 },
        { key: 'description', label: 'Cause and effect', type: 'textarea', value: r?.description, maxLength: 2000 },
        { key: 'likelihood', label: 'Likelihood', type: 'select', value: r ? String(r.likelihood) : '', options: scale(LIKELIHOOD) },
        { key: 'impact', label: 'Impact', type: 'select', value: r ? String(r.impact) : '', options: scale(IMPACT) },
        { key: 'mitigation', label: 'Mitigation', type: 'textarea', value: r?.mitigation, maxLength: 2000 },
        {
          key: 'residualLikelihood',
          label: 'Likelihood after mitigation',
          type: 'select',
          required: false,
          value: r?.residualLikelihood ? String(r.residualLikelihood) : '',
          options: scale(LIKELIHOOD),
        },
        {
          key: 'residualImpact',
          label: 'Impact after mitigation',
          type: 'select',
          required: false,
          value: r?.residualImpact ? String(r.residualImpact) : '',
          options: scale(IMPACT),
        },
        {
          key: 'status',
          label: 'Status',
          type: 'select',
          value: r?.status ?? 'OPEN',
          options: Object.entries(RISK_STATUS).map(([value, s]) => ({ value, label: s.label })),
        },
        await this.forms.ownerField(r?.owner.username),
        this.due(r?.dueDate),
        await this.workPackageField(r?.workPackage),
      ],
      submit: (v) => {
        const body = {
          version: r?.version ?? null,
          title: v['title'],
          description: v['description'],
          likelihood: num(v, 'likelihood'),
          impact: num(v, 'impact'),
          mitigation: v['mitigation'],
          residualLikelihood: num(v, 'residualLikelihood'),
          residualImpact: num(v, 'residualImpact'),
          owner: v['owner'],
          dueDate: v['dueDate'],
          status: v['status'],
          workPackage: text(v, 'workPackage'),
        };
        return r ? this.http.put<Risk>(`${API}/risks/${r.ref}`, body) : this.http.post<Risk>(`${API}/risks`, body);
      },
    });
  }

  /** @param replaces an accepted decision that the new proposal would replace */
  async decision(d?: Decision, replaces?: Decision): Promise<Decision | undefined> {
    const requirements = await firstValueFrom(this.http.get<TraceMatrix>('/api/requirements'));
    const reviews = await firstValueFrom(this.http.get<Page<ReviewSummary>>('/api/reviews', { params: { size: 100 } }));
    const from = d ?? replaces;
    const supersedes = d?.supersedes?.ref ?? replaces?.ref ?? null;
    return this.forms.open<Decision>({
      title: d ? `Edit proposal ${d.ref}` : replaces ? `Replace ${replaces.ref}` : 'Propose a decision',
      intro: supersedes ? `If accepted, it replaces ${supersedes}.` : 'A reviewer accepts or rejects the proposal.',
      submitLabel: d ? 'Save changes' : 'Propose decision',
      fields: [
        { key: 'title', label: 'Title', type: 'text', value: from?.title, maxLength: 160 },
        { key: 'context', label: 'Context', type: 'textarea', value: d?.context, maxLength: 2000 },
        { key: 'alternatives', label: 'Alternatives considered', type: 'textarea', value: d?.alternatives, maxLength: 2000 },
        { key: 'outcome', label: 'Proposed outcome', type: 'textarea', value: d?.outcome, maxLength: 2000 },
        { key: 'rationale', label: 'Reasons', type: 'textarea', value: d?.rationale, maxLength: 2000 },
        await this.workPackageField(from?.workPackage),
        {
          key: 'requirement',
          label: 'Requirement',
          type: 'select',
          required: false,
          value: from?.requirement?.ref ?? '',
          options: requirements.items.map((r) => ({ value: r.ref, label: `${r.ref} ${r.title}` })),
        },
        {
          key: 'review',
          label: 'Review',
          type: 'select',
          required: false,
          value: from?.review?.ref ?? '',
          options: reviews.items.map((r) => ({ value: r.ref, label: `${r.ref} ${r.finding.title}` })),
        },
      ],
      submit: (v) => {
        const body = {
          version: d?.version ?? null,
          title: v['title'],
          context: v['context'],
          alternatives: v['alternatives'],
          outcome: v['outcome'],
          rationale: v['rationale'],
          workPackage: text(v, 'workPackage'),
          requirement: text(v, 'requirement'),
          review: text(v, 'review'),
          supersedes,
        };
        return d ? this.http.put<Decision>(`${API}/decisions/${d.ref}`, body) : this.http.post<Decision>(`${API}/decisions`, body);
      },
    });
  }

  decide(d: Decision, accept: boolean): Promise<Decision | undefined> {
    const label = accept ? 'Accept decision' : 'Reject proposal';
    return this.forms.open<Decision>({
      title: `${label}: ${d.ref}`,
      intro: d.outcome,
      submitLabel: label,
      fields: [{ key: 'note', label: 'Reason', type: 'textarea', maxLength: 1000 }],
      submit: (v) => this.http.post<Decision>(`${API}/decisions/${d.ref}/decide`, { version: d.version, accept, note: v['note'] }),
    });
  }

  private due(value?: string): FieldSpec {
    return { key: 'dueDate', label: 'Due date', type: 'date', value: value ?? isoDate(14), min: isoDate() };
  }

  private async workPackageField(current?: { ref: string; title: string } | null): Promise<FieldSpec> {
    const all = await firstValueFrom(this.http.get<Page<WorkPackage>>(`${API}/work-packages`, { params: { size: 100 } }));
    const open = all.items.filter((w) => w.status === 'PLANNED' || w.status === 'ACTIVE' || w.ref === current?.ref);
    return {
      key: 'workPackage',
      label: 'Work package',
      type: 'select',
      required: false,
      value: current?.ref ?? '',
      options: open.map((w) => ({ value: w.ref, label: `${w.ref} ${w.title}` })),
    };
  }
}
