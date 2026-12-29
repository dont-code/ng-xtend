import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { ApplicationModelManagerService } from '../application-model-manager/application-model-manager.service';
import { Menu } from '@openng/optimus-ui/menu';
import { MenuItem } from '@openng/optimus-ui/api';
import { XtAction } from 'xt-components';

@Component({
  selector: 'app-host-menu',
  imports: [
    Menu
  ],
  templateUrl: './host-menu.component.html',
  styleUrl: './host-menu.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HostMenuComponent {
  appMgr = inject(ApplicationModelManagerService);
  menuClick= output();

  /** Converts the plugin-provided actions into menu entries; no menu logic lives in the host. */
  menus= computed<MenuItem[]> (() => this.toMenuItems(this.appMgr.actions()));

  protected toMenuItems(actions: XtAction<any>[]): MenuItem[] {
    return actions.map(action => ({
      label: action.info.label ?? action.name,
      icon: action.info.icon ?? action.info.iconUrl,
      title: action.info.description,
      disabled: !action.enabled(),
      routerLink: action.info.routerLink ?? ['action', action.name]
    }));
  }

  menuClicked($event: MouseEvent) {
    this.menuClick.emit();
  }
}
