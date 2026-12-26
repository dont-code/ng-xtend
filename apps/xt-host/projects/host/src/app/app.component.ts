import { Component, computed, HostListener, inject, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { ButtonModule } from '@openng/optimus-ui/button';
import { ToolbarModule } from '@openng/optimus-ui/toolbar';
import { Drawer } from '@openng/optimus-ui/drawer';
import { MenuModule } from '@openng/optimus-ui/menu';
import { MenuItem } from '@openng/optimus-ui/api';
import { HostMenuComponent } from './host-menu/host-menu.component';
import { Toast } from '@openng/optimus-ui/toast';
import { ApplicationModelManagerService } from './application-model-manager/application-model-manager.service';
import { XtAboutComponent } from 'xt-components';

type ThemeMode = 'light' | 'dark' | 'system';

/** Strips the `<base href>` part that points to the deployed apps (`/apps/<stage>/<app>/`). */
export function dashboardUrlFromBaseHref(baseHref: string): string {
  const appsIndex = baseHref.lastIndexOf('/apps/');
  return appsIndex >= 0 ? baseHref.slice(0, appsIndex + 1) : baseHref;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, ToolbarModule, ButtonModule, Drawer, HostMenuComponent, Toast, MenuModule, XtAboutComponent],
  providers: [],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  leftDrawerVisible = signal<boolean>(false);
  appMgr = inject(ApplicationModelManagerService);
  private readonly document = inject(DOCUMENT);

  /**
   * The host is deployed under `<dashboard-base>/apps/.../host/`, so the dashboard
   * is the base href with the trailing `/apps/.../` part removed. This keeps the
   * brand link working when dont-code is installed in a subpath.
   */
  readonly dashboardUrl = computed(() => dashboardUrlFromBaseHref(this.document.baseURI));

  readonly themeOptions: MenuItem[] = [
    {
      label: 'Light',
      icon: 'pi pi-sun',
      command: () => this.setThemeMode('light')
    },
    {
      label: 'Dark',
      icon: 'pi pi-moon',
      command: () => this.setThemeMode('dark')
    },
    {
      label: 'System',
      icon: 'pi pi-desktop',
      command: () => this.setThemeMode('system')
    }
  ];

  private readonly themeStorageKey = 'xt-host-theme-mode';
  private mediaQueryList = window.matchMedia('(prefers-color-scheme: dark)');

  constructor() {
    this.applySavedThemeMode();

    this.mediaQueryList.addEventListener('change', () => {
      if (this.getStoredThemeMode() === 'system') {
        this.applyTheme();
      }
    });
  }

  invertSidePanelVisibility() {
    this.leftDrawerVisible.update((oldValue) => !oldValue);
  }

  onMenuClick() {
    if (this.leftDrawerVisible()) {
      this.invertSidePanelVisibility();
    }
  }

  setThemeMode(mode: ThemeMode) {
    localStorage.setItem(this.themeStorageKey, mode);
    this.applyTheme();
  }

  getThemeMode(): ThemeMode {
    return this.getStoredThemeMode();
  }

  isDarkMode(): boolean {
    const mode = this.getStoredThemeMode();
    if (mode === 'dark') {
      return true;
    }

    if (mode === 'light') {
      return false;
    }

    return this.mediaQueryList.matches;
  }

  getThemeButtonIcon(): string {
    const mode = this.getStoredThemeMode();
    if (mode === 'system') {
      return 'pi pi-desktop';
    }

    return this.isDarkMode() ? 'pi pi-moon' : 'pi pi-sun';
  }

  getThemeButtonLabel(): string {
    const mode = this.getStoredThemeMode();
    if (mode === 'system') {
      return 'System';
    }

    return this.isDarkMode() ? 'Dark' : 'Light';
  }

  getThemeButtonSeverity(): 'secondary' | 'contrast' {
    return this.isDarkMode() ? 'contrast' : 'secondary';
  }

  private applySavedThemeMode() {
    if (!localStorage.getItem(this.themeStorageKey)) {
      localStorage.setItem(this.themeStorageKey, 'system');
    }

    this.applyTheme();
  }

  private applyTheme() {
    const mode = this.getStoredThemeMode();
    const useDark = mode === 'dark' || (mode === 'system' && this.mediaQueryList.matches);

    document.documentElement.classList.toggle('app-dark', useDark);
  }

  private getStoredThemeMode(): ThemeMode {
    return (localStorage.getItem(this.themeStorageKey) as ThemeMode | null) ?? 'system';
  }

  @HostListener('window:storage')
  onStorageChange() {
    this.applyTheme();
  }
}
