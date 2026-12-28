import '@angular/compiler';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { XtBaseContext, XtResolverService } from 'xt-components';
import { DemoMoneyAmountComponent } from './demo-money-amount.component';
import { DemoMoneyAmountHandler } from './demo-money-amount-handler';

describe('DemoMoneyAmount plugin registration', () => {
  it('resolves the component and type handler for demo-money-amount', () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const resolver = TestBed.inject(XtResolverService);
    const value = { amount: 120, currency: 'EUR' };

    resolver.registerPlugin({
      name: 'Demo Reporting Plugin',
      components: [
        {
          componentName: 'DemoMoneyAmount',
          componentClass: DemoMoneyAmountComponent,
          typesHandled: ['demo-money-amount'],
        },
      ],
      types: {
        'demo-money-amount': {
          numericField: 'amount',
          children: { amount: 'number', currency: 'string' },
        },
      },
      typeHandlers: [
        { typesHandled: ['demo-money-amount'], handlerClass: DemoMoneyAmountHandler },
      ],
    });

    const context = new XtBaseContext('INLINE_VIEW');
    context.setDisplayValue(value, 'demo-money-amount');
    const resolved = resolver.findBestComponent(context);
    expect(resolved.componentClass).toBe(DemoMoneyAmountComponent);

    const handler = resolver.typeResolver.findTypeHandler('demo-money-amount').handler;
    expect(handler).toBeInstanceOf(DemoMoneyAmountHandler);
    expect(handler?.numberToCalculate(value)).toBe(120);
    expect(handler?.stringToDisplay(value)).toContain('120');
  });
});
