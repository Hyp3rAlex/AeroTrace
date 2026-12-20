import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ComponentDetail, FindingStatus, Outcome } from '../core/models';
import { Session } from '../core/session';
import { Forms } from '../ui/forms';
import { Inspector } from './inspector';

const person = { username: 'engineer', displayName: 'Demo Engineer One', role: 'ENGINEER' as const };

function detail(outcome: Outcome | null, finding?: FindingStatus): ComponentDetail {
  const asset = { ref: 'AT-1', name: 'Asset' };
  return {
    ref: 'CMP-1',
    name: 'Fan rotor',
    meshKey: 'fan-rotor',
    description: 'Rotor',
    asset,
    status: 'DEVIATION',
    requirements: [
      {
        requirement: {
          ref: 'REQ-1',
          title: 'Clearance',
          description: '',
          category: 'ASSET',
          acceptanceCriteria: '1.2 to 1.8',
          unit: 'mm',
          minValue: 1.2,
          maxValue: 1.8,
          status: 'APPROVED',
        },
        inspections: outcome
          ? [
              {
                ref: 'INS-1',
                requirementRef: 'REQ-1',
                performedOn: '2026-12-01',
                observation: 'Gauge',
                measuredValue: 1.9,
                unit: 'mm',
                outcome,
                inspector: person,
                recordedAt: '2026-12-01T10:00:00Z',
              },
            ]
          : [],
      },
    ],
    findings: finding
      ? [
          {
            ref: 'QA-1',
            title: 'Too wide',
            severity: 'MAJOR',
            status: finding,
            asset,
            component: { ref: 'CMP-1', name: 'Fan rotor', meshKey: 'fan-rotor' },
            owner: person,
            dueDate: '2026-12-30',
            overdue: false,
            updatedAt: '2026-12-01T10:00:00Z',
          },
        ]
      : [],
  };
}

async function buttons(value: ComponentDetail, isEngineer = true): Promise<string[]> {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: Session, useValue: { isEngineer: signal(isEngineer) } }, { provide: Forms, useValue: {} }],
  });
  const fixture = TestBed.createComponent(Inspector);
  fixture.componentRef.setInput('detail', value);
  await fixture.whenStable();
  return [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].map((b) => b.textContent!.trim());
}

describe('Inspector', () => {
  it('offers a finding for a failure that nothing covers yet', async () => {
    expect(await buttons(detail('FAIL'))).toEqual(['Raise finding', 'Record inspection']);
  });
  it('offers a finding again when the earlier one is resolved', async () => {
    expect(await buttons(detail('FAIL', 'RESOLVED'))).toContain('Raise finding');
  });
  it('does not offer a second finding while one is active', async () => {
    expect(await buttons(detail('FAIL', 'IN_PROGRESS'))).toEqual(['Record inspection']);
  });
  it('offers only an inspection when nothing failed', async () => {
    expect(await buttons(detail('PASS'))).toEqual(['Record inspection']);
    TestBed.resetTestingModule();
    expect(await buttons(detail(null))).toEqual(['Record inspection']);
  });
  it('shows no write actions to other roles', async () => {
    expect(await buttons(detail('FAIL'), false)).toEqual([]);
  });
});
