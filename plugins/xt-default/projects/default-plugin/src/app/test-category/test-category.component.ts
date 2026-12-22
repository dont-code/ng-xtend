import { ChangeDetectionStrategy, Component, computed, effect, inject, model, OnDestroy, signal, untracked } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { XtRenderComponent, XtResolverService, updateFormGroupWithValue } from 'xt-components';
import { Panel } from '@openng/optimus-ui/panel';
import { XtTypeInfo } from 'xt-type';

/**
 * Demo page for the "category" type (string-derived, combo-box with existing/new values).
 * Displays a list of products; selecting one opens it in an editable object form.
 * The category combo-box proposes values already used in the list and accepts new ones.
 */
@Component({
  selector: 'app-test-category',
  imports: [
    ReactiveFormsModule,
    XtRenderComponent,
    Panel
  ],
  templateUrl: './test-category.component.html',
  styleUrl: './test-category.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TestCategoryComponent implements OnDestroy {

  protected builder = inject(FormBuilder);
  protected resolver = inject(XtResolverService);

  // Register the demo type locally so the "category" field resolves to the category component.
  static readonly PRODUCT_TYPE: XtTypeInfo = {
    categoryProduct: {
      children: {
        name: 'string',
        category: 'category',
        price: 'number'
      }
    }
  };

  // List demo: the category combo-box proposes values found across this list
  listValue = signal<any[]>([
    { name: 'Apple', category: 'Food', price: 1.2 },
    { name: 'Banana', category: 'Food', price: 0.8 },
    { name: 'Cola', category: 'Drinks', price: 1.5 },
    { name: 'T-Shirt', category: 'Clothes', price: 19.9 },
    { name: 'Coffee', category: 'Drinks', price: 2.5 }
  ]);

  listValueType = computed(() => 'categoryProduct[]');

  /** Currently selected row in the list view. */
  selectedModel = model<any>(null);

  /** Host form holds the selected item (for edit) and the list (so category can discover existing values). */
  hostForm = signal<FormGroup>(this.buildHostForm(null));

  private selectionSub: Subscription | null = null;
  private lastSelected: any = null;

  constructor() {
    // Register the demo type (idempotent for this page's purpose).
    this.resolver.registerTypes(TestCategoryComponent.PRODUCT_TYPE);
    this.resolver.resolvePendingReferences();

    // Rebuild the edit form when selection changes.
    effect(() => {
      const sel = this.selectedModel();
      untracked(() => {
        if (sel === this.lastSelected) return;
        this.lastSelected = sel;

        this.selectionSub?.unsubscribe();
        this.selectionSub = null;

        const host = this.buildHostForm(sel);
        this.hostForm.set(host);

        if (sel != null) {
          const selectedGroup = host.get('selected') as FormGroup;
          this.selectionSub = selectedGroup.valueChanges.subscribe((newVal) => {
            const currentList = this.listValue();
            const idx = currentList.indexOf(sel);
            if (idx >= 0) {
              // Mutate in place to preserve object identity (keeps table selection stable)
              // then emit a new array reference so signals/consumers notice the change.
              Object.assign(currentList[idx], newVal);
              for (const k of Object.keys(currentList[idx])) {
                if (!(k in (newVal as any))) delete currentList[idx][k];
              }
              const nextList = [...currentList];
              this.listValue.set(nextList);
              // Keep the products control in sync so category options recompute from form scan.
              host.get('products')?.setValue(nextList, { emitEvent: false });
            }
          });
        }
      });
    });
  }

  private buildHostForm(sel: any): FormGroup {
    const selectedGroup = new FormGroup({});
    if (sel != null) {
      updateFormGroupWithValue(selectedGroup, sel, 'categoryProduct', this.resolver.typeResolver);
    }
    return this.builder.group({
      // products is kept in the form so the category component can discover existing values.
      products: [this.listValue()],
      selected: selectedGroup
    });
  }

  ngOnDestroy(): void {
    this.selectionSub?.unsubscribe();
  }
}
