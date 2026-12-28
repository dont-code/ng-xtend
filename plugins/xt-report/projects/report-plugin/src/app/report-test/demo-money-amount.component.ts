import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { XtSimpleComponent } from 'xt-components';
import { DemoMoneyAmount } from './demo-money-amount.model';

/**
 * Plugin-style component rendering a complex `demo-money-amount` value.
 * Registered with `XtResolverService` so `<xt-render-sub>` in the report
 * viewer delegates display of money amounts to this component.
 */
@Component({
  selector: 'xt-demo-money-amount',
  imports: [CurrencyPipe],
  template: `
    @let amount = displayValue();
    @if (amount != null && amount.amount != null) {
      <span class="demo-money-amount">{{ amount.amount | currency: amount.currency }}</span>
    } @else {
      <span class="demo-money-amount">—</span>
    }
  `,
  styles: [
    `
      .demo-money-amount {
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemoMoneyAmountComponent extends XtSimpleComponent<DemoMoneyAmount> {}
