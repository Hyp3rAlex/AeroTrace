import { Dialog } from '@angular/cdk/dialog';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { Api } from '../core/api';
import { COMMAND, LIFECYCLE, SEVERITY, isoDate } from '../core/labels';
import { Action, AssetDetail, Command, FindingDetail, FindingInput, Inspection, Requirement, TransitionInput, User } from '../core/models';
import { FieldSpec, FieldValue, FormDialog, FormDialogData } from './form-dialog';

export type Values = Record<string, FieldValue>;

/** Opens the record forms. Each method resolves to the saved record, or undefined when cancelled. */
@Injectable({ providedIn: 'root' })
export class Forms {
  private readonly dialog = inject(Dialog);
  private readonly api = inject(Api);
  private readonly http = inject(HttpClient);

  inspect(component: { ref: string; name: string }, requirement: Requirement): Promise<Inspection | undefined> {
    const measured = requirement.unit !== null;
    return this.open<Inspection>({
      title: `Record inspection on ${component.name}`,
      intro: `${requirement.ref} ${requirement.title}. ${requirement.acceptanceCriteria}.`,
      submitLabel: 'Record inspection',
      fields: [
        { key: 'performedOn', label: 'Inspection date', type: 'date', value: isoDate(), max: isoDate() },
        measured
          ? {
              key: 'measuredValue',
              label: `Measured value in ${requirement.unit}`,
              type: 'number',
              hint: 'The server compares the value with the limits and sets the outcome.',
            }
          : {
              key: 'outcome',
              label: 'Are the acceptance criteria met?',
              type: 'select',
              options: [
                { value: 'PASS', label: 'Yes, passed' },
                { value: 'FAIL', label: 'No, failed' },
              ],
            },
        { key: 'observation', label: 'Observation', type: 'textarea', maxLength: 2000, hint: 'Method, position and what you saw.' },
      ],
      submit: (v) =>
        this.api.recordInspection({
          componentRef: component.ref,
          requirementRef: requirement.ref,
          performedOn: String(v['performedOn']),
          observation: String(v['observation']),
          measuredValue: measured ? Number(v['measuredValue']) : null,
          outcome: measured ? null : (v['outcome'] as 'PASS' | 'FAIL'),
        }),
    });
  }

  async raiseFinding(inspection: Inspection, requirement: Requirement): Promise<FindingDetail | undefined> {
    return this.open<FindingDetail>({
      title: 'Raise finding',
      intro: `From failed inspection ${inspection.ref} against ${requirement.ref} ${requirement.title}.`,
      submitLabel: 'Raise finding',
      fields: await this.findingFields(),
      submit: (v) => this.api.raiseFinding(inspection.ref, this.findingInput(v)),
    });
  }

  async editFinding(finding: FindingDetail): Promise<FindingDetail | undefined> {
    return this.open<FindingDetail>({
      title: `Edit ${finding.ref}`,
      submitLabel: 'Save changes',
      fields: await this.findingFields(finding),
      submit: (v) => this.api.updateFinding(finding.ref, finding.version, this.findingInput(v)),
    });
  }

  async addAction(finding: FindingDetail): Promise<FindingDetail | undefined> {
    return this.open<FindingDetail>({
      title: `Add corrective action to ${finding.ref}`,
      submitLabel: 'Add action',
      fields: [
        { key: 'description', label: 'What needs to be done?', type: 'textarea', maxLength: 1000 },
        await this.ownerField(finding.owner.username),
        {
          key: 'dueDate',
          label: 'Due date',
          type: 'date',
          value: finding.dueDate >= isoDate() ? finding.dueDate : isoDate(),
          min: isoDate(),
        },
        { key: 'mandatory', label: 'Must be done before verification', type: 'checkbox', value: true },
      ],
      submit: (v) =>
        this.api.addAction(finding.ref, {
          description: String(v['description']),
          owner: String(v['owner']),
          dueDate: String(v['dueDate']),
          mandatory: v['mandatory'] === true,
        }),
    });
  }

  completeAction(action: Action): Promise<FindingDetail | undefined> {
    return this.open<FindingDetail>({
      title: `Complete ${action.ref}`,
      intro: action.description,
      submitLabel: 'Complete action',
      fields: [{ key: 'note', label: 'What was done?', type: 'textarea', maxLength: 1000 }],
      submit: (v) => this.api.completeAction(action.ref, String(v['note'])),
    });
  }

  /** Steps that need a note open a dialog; starting work does not. */
  async transition(finding: FindingDetail, command: Command): Promise<FindingDetail | undefined> {
    const { label, note } = COMMAND[command];
    const send = (text: string | null, evidence: string | null, followUp: TransitionInput['followUp'] = null) =>
      this.api.transition(finding.ref, { command, version: finding.version, note: text, evidenceInspectionRef: evidence, followUp });
    if (!note) return firstValueFrom(send(null, null));
    const fields: FieldSpec[] = [{ key: 'note', label: note, type: 'textarea', maxLength: 1000 }];
    if (command === 'SUBMIT') {
      fields.unshift({
        key: 'evidence',
        label: 'Evidence: passing re-inspection',
        type: 'select',
        value: finding.evidenceCandidates[0]?.ref ?? '',
        options: finding.evidenceCandidates.map((i) => ({
          value: i.ref,
          label: `${i.ref} on ${i.performedOn}${i.measuredValue === null ? '' : `, ${i.measuredValue} ${i.unit}`}`,
        })),
      });
    }
    if (command === 'REJECT') {
      fields.push(
        {
          key: 'followUp',
          label: 'Follow-up action',
          type: 'textarea',
          required: false,
          maxLength: 1000,
          hint: 'Adds a mandatory corrective action. The next submission has to wait for it.',
        },
        { ...(await this.ownerField(finding.owner.username)), label: 'Owner of the follow-up' },
        { key: 'dueDate', label: 'Follow-up due', type: 'date', value: isoDate(7), min: isoDate() },
      );
    }
    return this.open<FindingDetail>({
      title: `${label}: ${finding.ref}`,
      submitLabel: label,
      fields,
      submit: (v) => {
        const description = String(v['followUp'] ?? '').trim();
        return send(
          String(v['note']),
          v['evidence'] ? String(v['evidence']) : null,
          description ? { description, owner: String(v['owner']), dueDate: String(v['dueDate']) } : null,
        );
      },
    });
  }

  private async findingFields(f?: FindingDetail): Promise<FieldSpec[]> {
    return [
      { key: 'title', label: 'Title', type: 'text', value: f?.title, maxLength: 160 },
      { key: 'description', label: 'Description', type: 'textarea', value: f?.description, maxLength: 2000 },
      {
        key: 'severity',
        label: 'Severity',
        type: 'select',
        value: f?.severity,
        options: Object.entries(SEVERITY).map(([value, label]) => ({ value, label })),
      },
      await this.ownerField(f?.owner.username),
      { key: 'dueDate', label: 'Due date', type: 'date', value: f?.dueDate ?? isoDate(14), min: isoDate() },
    ];
  }

  editAsset(a: AssetDetail): Promise<AssetDetail | undefined> {
    return this.open<AssetDetail>({
      title: `Edit ${a.ref}`,
      intro: 'Reference, serial number, type and 3D model identify the asset and stay as they are.',
      submitLabel: 'Save changes',
      fields: [
        { key: 'name', label: 'Name', type: 'text', value: a.name, maxLength: 120 },
        { key: 'description', label: 'Description', type: 'textarea', value: a.description, maxLength: 1000 },
        { key: 'location', label: 'Location', type: 'text', value: a.location, maxLength: 120 },
        {
          key: 'lifecycleStatus',
          label: 'Lifecycle',
          type: 'select',
          value: a.lifecycleStatus,
          options: Object.entries(LIFECYCLE).map(([value, label]) => ({ value, label })),
          hint: 'An asset can only be retired when all its findings are resolved.',
        },
      ],
      submit: (v) => this.http.put<AssetDetail>(`/api/assets/${a.ref}`, { version: a.version, ...v }),
    });
  }

  async ownerField(value?: string): Promise<FieldSpec> {
    const users = await firstValueFrom(this.http.get<User[]>('/api/users'));
    return {
      key: 'owner',
      label: 'Owner',
      type: 'select',
      value,
      options: users.filter((u) => u.role === 'ENGINEER').map((u) => ({ value: u.username, label: u.displayName })),
    };
  }

  private findingInput(v: Values): FindingInput {
    return {
      title: String(v['title']),
      description: String(v['description']),
      severity: v['severity'] as FindingInput['severity'],
      owner: String(v['owner']),
      dueDate: String(v['dueDate']),
    };
  }

  open<T>(data: FormDialogData & { submit: (v: Values) => Observable<T> }): Promise<T | undefined> {
    return firstValueFrom(this.dialog.open<T>(FormDialog, { data, ariaLabelledBy: 'dialog-title', autoFocus: 'first-tabbable' }).closed);
  }
}
