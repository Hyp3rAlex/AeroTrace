import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { needsAttention } from './first-asset';

describe('needsAttention', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] }));

  it('returns the reference the server chose', async () => {
    const answer = needsAttention(TestBed.inject(HttpClient));
    TestBed.inject(HttpTestingController).expectOne('/api/assets/needs-attention').flush({ ref: 'AT-0042' });
    expect(await answer).toBe('AT-0042');
  });

  it('has no answer for an empty registry', async () => {
    const answer = needsAttention(TestBed.inject(HttpClient));
    TestBed.inject(HttpTestingController).expectOne('/api/assets/needs-attention').flush(null, { status: 204, statusText: 'No Content' });
    expect(await answer).toBeNull();
  });
});
