import { InjectionToken } from '@angular/core';

/** Build information injected into an application at compile time. */
export interface XtBuildInfo {
  /** Human-readable application name. */
  appName: string;
  /** Application version, e.g. `1.5.2`. */
  version: string;
  /** ISO-8601 compilation timestamp, empty for development builds. */
  builtAt: string;
}

/** Token used by `XtAboutComponent` to read the host application's build info. */
export const XT_BUILD_INFO = new InjectionToken<XtBuildInfo>('XT_BUILD_INFO', {
  providedIn: 'root',
  factory: () => ({ appName: 'ng-xtend', version: 'development', builtAt: '' })
});
