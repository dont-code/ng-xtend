import { ApplicationConfig, inject, provideBrowserGlobalErrorListeners, provideZonelessChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideOptimus } from '@openng/optimus-ui/config';
import Aura from '@openng/optimus-ui-themes/aura';
import { provideHttpClient } from '@angular/common/http';
import { DC_PROJECT_CONFIGURATION } from 'dc-workflow';
import { DemoReportConfigService } from './report-test/demo-report-config.service';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideHttpClient(),
    provideAnimationsAsync(),
    provideOptimus({
      theme: {
        preset: Aura
      }
    }),
    provideRouter(routes),
    {
      provide: DC_PROJECT_CONFIGURATION,
      useFactory: () => {
        const demoConfig = inject(DemoReportConfigService);
        return () => ({ reports: demoConfig.reports() });
      },
    },
  ],
};
