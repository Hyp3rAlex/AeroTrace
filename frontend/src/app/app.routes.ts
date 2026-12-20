import { Routes } from '@angular/router';
import { signedIn } from './core/session';

export const routes: Routes = [
  { path: 'sign-in', title: 'Sign in | AeroTrace', loadComponent: () => import('./shell/sign-in').then((m) => m.SignIn) },
  {
    path: '',
    canActivate: [signedIn],
    loadComponent: () => import('./shell/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'assets/AT-0042' },
      { path: 'assets', pathMatch: 'full', redirectTo: 'assets/AT-0042' },
      { path: 'assets/:ref', title: 'Assets | AeroTrace', loadComponent: () => import('./workspace/workspace').then((m) => m.Workspace) },
      {
        path: 'findings',
        title: 'Findings | AeroTrace',
        loadComponent: () => import('./findings/finding-list').then((m) => m.FindingList),
      },
      {
        path: 'findings/:ref',
        title: 'Finding | AeroTrace',
        loadComponent: () => import('./findings/finding-page').then((m) => m.FindingPage),
      },
      {
        path: 'verification',
        title: 'Software verification | AeroTrace',
        loadComponent: () => import('./verification/verification').then((m) => m.Verification),
      },
      {
        path: 'verification/:ref',
        title: 'Software verification | AeroTrace',
        loadComponent: () => import('./verification/verification').then((m) => m.Verification),
      },
      {
        path: 'traceability',
        title: 'Traceability | AeroTrace',
        loadComponent: () => import('./traceability/matrix').then((m) => m.TraceabilityMatrix),
      },
      {
        path: 'traceability/graph',
        title: 'Traceability graph | AeroTrace',
        loadComponent: () => import('./traceability/graph').then((m) => m.TraceabilityGraph),
      },
      {
        path: 'timeline',
        title: 'Timeline | AeroTrace',
        loadComponent: () => import('./traceability/timeline').then((m) => m.Timeline),
      },
      { path: 'audit', title: 'Audit log | AeroTrace', loadComponent: () => import('./shell/audit-log').then((m) => m.AuditLog) },
    ],
  },
  { path: '**', redirectTo: '' },
];
