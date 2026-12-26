import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { XtAboutComponent } from 'xt-components';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, XtAboutComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('wfw-tester');
}
