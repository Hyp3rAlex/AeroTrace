import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { applyStoredTheme } from './app/core/theme';

applyStoredTheme(); // before the first paint of the application

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
