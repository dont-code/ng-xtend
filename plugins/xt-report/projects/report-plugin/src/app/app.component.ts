import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { XtAboutComponent, XtResolverService } from 'xt-components';
import { registerReportPlugin } from '../../../report/src/lib/register';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, XtAboutComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  title = 'ReportTester';

  protected resolverService = inject(XtResolverService);

  constructor() {
    registerReportPlugin(this.resolverService);
  }
}
