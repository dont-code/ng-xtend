import { describe, expect, it } from 'vitest';
import { AbstractTypeHandler, SpecialFields, xtTypeManager } from 'xt-type';
import {
  displayForReport,
  fieldTypeName,
  isComplexValue,
  numberForCalculation,
  typeHandlerFor,
} from './report-value';

class MoneyAmountHandler extends AbstractTypeHandler<any> {
  constructor() {
    super(new SpecialFields<any>().setNumericValueField('amount'));
  }
  override createNew(): any {
    return { amount: 0, currency: 'EUR' };
  }
  override numberToCalculate(value: any): number | undefined {
    return value?.amount;
  }
  override stringToDisplay(value: any): string {
    return `${value?.amount} ${value?.currency}`;
  }
}

xtTypeManager().addRootType(
  'test-money-amount',
  { numericField: 'amount', children: { amount: 'number', currency: 'string' } },
  new MoneyAmountHandler(),
);
xtTypeManager().addRootType('test-sale', {
  children: {
    product: 'string',
    amount: 'test-money-amount',
  },
});

describe('report-value complex type support', () => {
  it('identifies complex values', () => {
    expect(isComplexValue({ amount: 10 })).toBe(true);
    expect(isComplexValue(new Date())).toBe(false);
    expect(isComplexValue([1, 2])).toBe(false);
    expect(isComplexValue(10)).toBe(false);
    expect(isComplexValue(null)).toBe(false);
  });

  it('uses AbstractTypeHandler.numberToCalculate for complex values', () => {
    const value = { amount: 125.5, currency: 'EUR' };
    expect(typeHandlerFor(value)).toBeInstanceOf(MoneyAmountHandler);
    expect(numberForCalculation(value)).toBe(125.5);
    expect(typeHandlerFor(value, 'test-money-amount')).toBeInstanceOf(MoneyAmountHandler);
    expect(numberForCalculation(value, 'test-money-amount')).toBe(125.5);
  });

  it('keeps primitive numeric values working', () => {
    expect(numberForCalculation(42)).toBe(42);
    expect(numberForCalculation('42')).toBe(42);
    expect(numberForCalculation('abc')).toBeUndefined();
    expect(numberForCalculation(undefined)).toBeUndefined();
  });

  it('formats complex values through the type handler', () => {
    expect(displayForReport({ amount: 125.5, currency: 'EUR' })).toBe('125.5 EUR');
    expect(displayForReport(42)).toBe(42);
  });

  it('resolves field types from the entity type hierarchy', () => {
    expect(fieldTypeName('test-sale', 'amount')).toBe('test-money-amount');
    expect(fieldTypeName('test-sale', 'product')).toBe('string');
    expect(fieldTypeName(undefined, 'amount')).toBeUndefined();
  });
});
