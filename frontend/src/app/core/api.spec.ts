import { HttpErrorResponse } from '@angular/common/http';
import { toProblem } from './api';

describe('toProblem', () => {
  it('passes on the reason and the field messages from the server', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { detail: 'Some fields need attention.', fields: { title: 'Enter a title.' } },
    });
    expect(toProblem(error)).toEqual({ message: 'Some fields need attention.', fields: { title: 'Enter a title.' } });
  });

  it.each([0, 502, 503, 504])('explains an unreachable server for status %s', (status) => {
    expect(toProblem(new HttpErrorResponse({ status })).message).toContain('cannot be reached');
  });

  it('explains missing permission and expired sessions', () => {
    expect(toProblem(new HttpErrorResponse({ status: 403 })).message).toContain('role');
    expect(toProblem(new HttpErrorResponse({ status: 401 })).message).toContain('Sign in again');
  });

  it('does not expose unknown exceptions', () => {
    expect(toProblem(new Error('internal detail')).message).not.toContain('internal detail');
  });
});
