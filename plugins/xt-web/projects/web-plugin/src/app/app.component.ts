import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { StoreTestHelper, XtAboutComponent, XtResolverService } from 'xt-components';
import { registerWebPlugin } from '../../../web/src/lib/register';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, XtAboutComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  title = 'WebTester';

  protected resolverService = inject (XtResolverService);

  constructor () {
    registerWebPlugin(this.resolverService);
  }

}
