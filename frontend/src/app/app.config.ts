import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { sessionExpiry } from './core/session';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Angular adds the X-XSRF-TOKEN header from the XSRF-TOKEN cookie by default.
    provideHttpClient(withInterceptors([sessionExpiry])),
    provideRouter(routes, withComponentInputBinding()),
  ],
};
