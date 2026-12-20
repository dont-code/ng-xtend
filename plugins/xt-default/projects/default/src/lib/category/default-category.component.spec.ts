import { TestBed } from '@angular/core/testing';

import { DefaultCategoryComponent } from './default-category.component';
import { provideZonelessChangeDetection } from '@angular/core';
import { registerDefaultPlugin } from '../register';
import { HostTestTypedFormComponent, XtBaseContext, XtResolverService } from 'xt-components';
import { By } from '@angular/platform-browser';
import { beforeEach, describe, expect, it } from 'vitest';
import { AutoComplete } from '@openng/optimus-ui/autocomplete';

describe('DefaultCategoryComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DefaultCategoryComponent],
      providers: [provideZonelessChangeDetection()]
    })
    .compileComponents();

    registerDefaultPlugin(TestBed.inject(XtResolverService));
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(DefaultCategoryComponent);
    const context = new XtBaseContext<string>('FULL_VIEW');
    context.setDisplayValue('Food');
    fixture.componentRef.setInput('context', context);
    fixture.detectChanges();
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should display value in non-edit mode', () => {
    const fixture = TestBed.createComponent(DefaultCategoryComponent);
    const context = new XtBaseContext<string>('FULL_VIEW');
    context.setDisplayValue('Food');
    fixture.componentRef.setInput('context', context);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Food');
  });

  it('should edit category in a form and allow a new value', () => {
    const hostFixture = TestBed.createComponent(HostTestTypedFormComponent);
    hostFixture.componentRef.setInput('formDescription', {
      category: 'Food'
    });
    hostFixture.componentRef.setInput('controlName', 'category');
    hostFixture.componentRef.setInput('valueType', 'category');

    const host = hostFixture.componentInstance;
    hostFixture.detectChanges();

    const categoryComponent = hostFixture.debugElement.query(By.directive(DefaultCategoryComponent));
    expect(categoryComponent).toBeTruthy();

    const autocomplete = categoryComponent.query(By.directive(AutoComplete));
    expect(autocomplete).toBeTruthy();

    // Simulate user typing/selecting a new value through the form control
    host.patchValue('category', 'Drinks');
    hostFixture.detectChanges();

    expect(host.createdFormGroup().value['category']).toEqual('Drinks');
  });

  it('should propose existing values from the containing list', () => {
    // Build a set context containing a list of items, then a subcontext for one item's category field.
    const list = [
      { name: 'Apple', category: 'Food' },
      { name: 'Banana', category: 'Food' },
      { name: 'Cola', category: 'Drinks' },
      { name: 'Shirt', category: 'Clothes' }
    ];

    const setContext = new XtBaseContext<any>('FULL_VIEW');
    setContext.setDisplayValue(list, 'object[]');

    const elementContext = setContext.elementSetContext(0); // Apple
    const categoryContext = elementContext.subContext('category', 'category');

    const fixture = TestBed.createComponent(DefaultCategoryComponent);
    fixture.componentRef.setInput('context', categoryContext);
    fixture.detectChanges();

    const options = fixture.componentInstance.allOptions();
    expect(options).toEqual(['Clothes', 'Drinks', 'Food']);

    // Filtering
    fixture.componentInstance.filterOptions({ originalEvent: new Event('input'), query: 'dr' } as any);
    expect(fixture.componentInstance.filteredOptions()).toEqual(['Drinks']);
  });
});
