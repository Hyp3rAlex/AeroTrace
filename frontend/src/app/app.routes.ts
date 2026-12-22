import { Routes } from '@angular/router';
import { signedIn } from './core/session';
import { openFirstAsset } from './workspace/first-asset';

export const routes: Routes = [
  { path: 'sign-in', title: 'Sign in | AeroTrace', loadComponent: () => import('./shell/sign-in').then((m) => m.SignIn) },
  {
    // the product story: no data, no sign-in, its own header; the links into the application still ask for sign-in
    path: 'studio',
    title: 'Aerospace Studio | AeroTrace',
    loadComponent: () => import('./presentation/studio-page').then((m) => m.StudioPage),
  },
  {
    // Phase 3.1 motion experiments: no data, no sign-in
    path: 'lab/motion',
    title: 'Motion lab | AeroTrace',
    loadComponent: () => import('./lab/motion-lab').then((m) => m.MotionLab),
  },
  {
    path: 'lab/concepts/a/:screen',
    title: 'Concept A | AeroTrace',
    loadComponent: () => import('./lab/concepts/concept-a').then((m) => m.ConceptA),
  },
  {
    path: 'lab/concepts/b/:screen',
    title: 'Concept B | AeroTrace',
    loadComponent: () => import('./lab/concepts/concept-b').then((m) => m.ConceptB),
  },
  {
    path: 'lab/concepts/c/:screen',
    title: 'Concept C | AeroTrace',
    loadComponent: () => import('./lab/concepts/concept-c').then((m) => m.ConceptC),
  },
  { path: 'lab/bench', title: 'Motion bench | AeroTrace', loadComponent: () => import('./lab/bench').then((m) => m.Bench) },
  {
    // outside the shell: the page is made for paper; before the shell, whose last child takes every other address
    path: 'findings/:ref/packet',
    title: 'Review packet | AeroTrace',
    canActivate: [signedIn],
    loadComponent: () => import('./reviews/packet').then((m) => m.PacketPage),
  },
  {
    path: '',
    canActivate: [signedIn],
    loadComponent: () => import('./shell/shell').then((m) => m.Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'assets' },
      {
        path: 'assets',
        pathMatch: 'full',
        title: 'Assets | AeroTrace',
        canActivate: [openFirstAsset],
        loadComponent: () => import('./workspace/no-assets').then((m) => m.NoAssets),
      },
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
        path: 'reviews',
        title: 'Reviews | AeroTrace',
        loadComponent: () => import('./reviews/review-list').then((m) => m.ReviewList),
      },
      {
        path: 'reviews/:ref',
        title: 'Review | AeroTrace',
        loadComponent: () => import('./reviews/review-page').then((m) => m.ReviewPage),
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
        path: 'planning',
        loadComponent: () => import('./planning/planning').then((m) => m.Planning),
        children: [
          {
            path: '',
            pathMatch: 'full',
            title: 'Planning | AeroTrace',
            loadComponent: () => import('./planning/overview').then((m) => m.PlanningOverviewPage),
          },
          {
            path: 'work-packages',
            title: 'Work packages | AeroTrace',
            loadComponent: () => import('./planning/work-packages').then((m) => m.WorkPackages),
          },
          { path: 'risks', title: 'Risks | AeroTrace', loadComponent: () => import('./planning/risks').then((m) => m.Risks) },
          {
            path: 'decisions',
            title: 'Decisions | AeroTrace',
            loadComponent: () => import('./planning/decisions').then((m) => m.Decisions),
          },
        ],
      },
      {
        path: 'timeline',
        title: 'Timeline | AeroTrace',
        loadComponent: () => import('./traceability/timeline').then((m) => m.Timeline),
      },
      { path: 'audit', title: 'Audit log | AeroTrace', loadComponent: () => import('./shell/audit-log').then((m) => m.AuditLog) },
      { path: '**', title: 'Page not found | AeroTrace', loadComponent: () => import('./shell/not-found').then((m) => m.NotFound) },
    ],
  },
];
