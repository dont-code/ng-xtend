import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { Button } from '@openng/optimus-ui/button';
import { Dialog } from '@openng/optimus-ui/dialog';
import { Tooltip } from '@openng/optimus-ui/tooltip';
import { XT_BUILD_INFO, XtBuildInfo } from './xt-build-info';

/** Displays an "About" button opening a dialog with the version and build date/time. */
@Component({
  selector: 'xt-about',
  standalone: true,
  imports: [Button, Dialog, Tooltip],
  templateUrl: './xt-about.component.html',
  styleUrl: './xt-about.component.css'
})
export class XtAboutComponent {
  private readonly injected = inject(XT_BUILD_INFO);
  private readonly document = inject(DOCUMENT);

  readonly appName = input<string>(this.injected.appName);

  constructor() {
    // Pre-load the generated build info so it is available before the dialog opens.
    void this.loadBuildInfo();
  }

  protected readonly visible = signal(false);
  protected readonly loaded = signal<Partial<XtBuildInfo> | null>(null);
  protected readonly info = computed<XtBuildInfo>(() => ({
    ...this.injected,
    appName: this.appName(),
    ...(this.loaded() ?? {})
  }));
  protected readonly formattedBuildDate = computed(() => formatBuildDate(this.info().builtAt));

  protected open(): void {
    this.visible.set(true);
    void this.loadBuildInfo();
  }

  /** Reads the build-info.json file emitted next to index.html by the build. */
  private async loadBuildInfo(): Promise<void> {
    if (typeof fetch !== 'function') return;
    try {
      const url = new URL('build-info.json', this.document.baseURI);
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) {
        return;
      }

      const data: unknown = await response.json();
      if (data && typeof data === 'object') {
        const record = data as Record<string, unknown>;
        const loaded: Partial<XtBuildInfo> = {};
        if (typeof record['appName'] === 'string') loaded.appName = record['appName'];
        if (typeof record['version'] === 'string') loaded.version = record['version'];
        if (typeof record['builtAt'] === 'string') loaded.builtAt = record['builtAt'];
        this.loaded.set(loaded);
      }
    } catch {
      // Keep the default build info when no build-info.json is available.
    }
  }
}

function formatBuildDate(builtAt: string): string {
  if (!builtAt) {
    return 'Development build';
  }

  const date = new Date(builtAt);
  if (Number.isNaN(date.getTime())) {
    return builtAt;
  }

  return `${date.toISOString().slice(0, 19).replace('T', ' ')} UTC`;
}
