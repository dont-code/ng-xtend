import { AbstractTypeHandler, SpecialFields } from 'xt-type';
import { DemoMoneyAmount } from './demo-money-amount.model';

/**
 * Demo type handler for a complex money amount value.
 *
 * `numberToCalculate()` is used by the report viewer to sort, group, filter,
 * aggregate and plot money amounts; `stringToDisplay()` supplies labels for
 * graphs and group headers (table/list cells are rendered by
 * `DemoMoneyAmountComponent` through `<xt-render-sub>`).
 */
export class DemoMoneyAmountHandler extends AbstractTypeHandler<DemoMoneyAmount> {
  constructor() {
    super(new SpecialFields<DemoMoneyAmount>().setNumericValueField('amount'));
  }

  override createNew(): DemoMoneyAmount {
    return { amount: 0, currency: 'EUR' };
  }

  override numberToCalculate(value: DemoMoneyAmount): number | undefined {
    return value?.amount;
  }

  override stringToDisplay(value: DemoMoneyAmount): string {
    if (value?.amount == null) return '';
    try {
      return new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency: value.currency ?? 'EUR',
      }).format(value.amount);
    } catch {
      return `${value.amount} ${value.currency ?? ''}`.trim();
    }
  }
}
