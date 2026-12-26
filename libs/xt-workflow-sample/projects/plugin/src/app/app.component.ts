import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Toolbar } from '@openng/optimus-ui/toolbar';
import { XtAboutComponent, XtResolverService } from 'xt-components';
import { registerWorkflowSamplePlugin } from '../../../lib/src/lib/register';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Toolbar, XtAboutComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent {
  title = 'WorkflowSampleTester';

  protected resolverService = inject(XtResolverService);

  constructor() {
    registerWorkflowSamplePlugin(this.resolverService);
  }
}
