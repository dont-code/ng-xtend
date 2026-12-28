import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { ApplicationModelManagerService } from '../application-model-manager/application-model-manager.service';
import { Menu } from '@openng/optimus-ui/menu';
import { MenuItem } from '@openng/optimus-ui/api';
import { XtActionItem } from 'xt-components';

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

  /** Converts the plugin-provided action items into menu entries; no menu logic lives in the host. */
  menus= computed<MenuItem[]> (() => this.toMenuItems(this.appMgr.actionItems()));

  protected toMenuItems(items: XtActionItem[]): MenuItem[] {
    return items.map(item => ({
      label: item.label,
      icon: item.icon,
      title: item.description,
      disabled: item.disabled,
      routerLink: item.routerLink ?? ['action', item.id],
      items: item.items != null ? this.toMenuItems(item.items) : undefined
    }));
  }

  menuClicked($event: MouseEvent) {
    this.menuClick.emit();
  }
}
