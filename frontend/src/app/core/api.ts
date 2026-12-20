import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ActionInput, FindingDetail, FindingInput, Inspection, InspectionInput, RequirementDetail, TransitionInput } from './models';

/** Write operations. Reads use `httpResource` in the components that show the data. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  recordInspection(input: InspectionInput): Observable<Inspection> {
    return this.http.post<Inspection>('/api/inspections', input);
  }
  raiseFinding(inspectionRef: string, input: FindingInput): Observable<FindingDetail> {
    return this.http.post<FindingDetail>('/api/findings', { inspectionRef, ...input });
  }
  updateFinding(ref: string, version: number, input: FindingInput): Observable<FindingDetail> {
    return this.http.put<FindingDetail>(`/api/findings/${ref}`, { version, ...input });
  }
  addAction(findingRef: string, input: ActionInput): Observable<FindingDetail> {
    return this.http.post<FindingDetail>(`/api/findings/${findingRef}/actions`, input);
  }
  completeAction(actionRef: string, note: string): Observable<FindingDetail> {
    return this.http.post<FindingDetail>(`/api/actions/${actionRef}/complete`, { note });
  }
  transition(findingRef: string, input: TransitionInput): Observable<FindingDetail> {
    return this.http.post<FindingDetail>(`/api/findings/${findingRef}/transitions`, input);
  }
  linkTest(requirementRef: string, testKey: string, rationale: string): Observable<RequirementDetail> {
    return this.http.post<RequirementDetail>(`/api/requirements/${requirementRef}/tests`, { testKey, rationale });
  }
  unlinkTest(requirementRef: string, key: string): Observable<RequirementDetail> {
    return this.http.delete<RequirementDetail>(`/api/requirements/${requirementRef}/tests`, { params: { key } });
  }
}

export interface ApiProblem {
  message: string;
  fields: Record<string, string>;
}

/** Turns any HTTP failure into a message that says what happened and what to do. */
export function toProblem(error: unknown): ApiProblem {
  if (!(error instanceof HttpErrorResponse)) {
    return { message: 'Something unexpected happened. Reload the page and try again.', fields: {} };
  }
  const fields = (error.error?.fields ?? {}) as Record<string, string>;
  if (error.status === 0 || error.status === 502 || error.status === 503 || error.status === 504) {
    return { message: 'The server cannot be reached. Check that the API is running, then try again.', fields };
  }
  if (error.status === 401) return { message: 'Your session has ended. Sign in again.', fields };
  if (typeof error.error?.detail === 'string') return { message: error.error.detail, fields };
  if (error.status === 403) return { message: 'Your role does not allow this.', fields };
  return { message: `The server reported an error (${error.status}). Try again.`, fields };
}
