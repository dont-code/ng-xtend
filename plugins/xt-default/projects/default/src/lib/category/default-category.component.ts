import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { StoreSupport, XtSimpleComponent } from 'xt-components';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { AutoComplete, AutoCompleteCompleteEvent } from '@openng/optimus-ui/autocomplete';
import { firstValueFrom } from 'rxjs';

/**
 * Displays / edits a "category" value (a string-derived type) using a combo-box.
 * Existing values are collected from the same field across all items in the current list.
 * The user can pick an existing value or type a new one.
 */
@Component({
  selector: 'xt-default-category',
  imports: [
    ReactiveFormsModule,
    FormsModule,
    AutoComplete
  ],
  templateUrl: './default-category.component.html',
  styleUrl: './default-category.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DefaultCategoryComponent extends XtSimpleComponent<string> {

  /** Filtered suggestions shown in the dropdown. */
  filteredOptions = signal<string[]>([]);

  /** Options loaded from the store (same approach as many-to-one ref). */
  private storeOptions = signal<string[]>([]);
  private storeLoadStarted = false;

  /** All distinct category values available for this field. */
  allOptions(): string[] {
    const fieldName = this.context().subName;
    if (!fieldName) return [];

    // Trigger async store load (best-effort, like many-to-one ref).
    this.ensureStoreOptionsLoaded(fieldName);

    const values: string[] = [];

    // 1) Primary: values from the containing list in the context hierarchy.
    const list = this.findContainingList();
    if (list) {
      for (const item of list) {
        const v = item?.[fieldName];
        if (typeof v === 'string') values.push(v);
      }
    }

    // 2) Fallback: scan the root form raw value for arrays containing this field.
    if (values.length === 0) {
      const form = this.formGroupIfAny();
      if (form) {
        const root = this.findRootForm(form);
        const rootVal = root.getRawValue?.();
        values.push(...this.collectFieldValues(rootVal, fieldName));
      }
    }

    // 3) Values loaded from the store (covers editing outside an in-memory list).
    values.push(...this.storeOptions());

    // Always include the current value so it remains selectable.
    const current = this.readCurrentValue();
    if (typeof current === 'string' && current.trim().length > 0) {
      values.push(current);
    }

    return this.normalizeOptions(values);
  }

  private readCurrentValue(): string | null {
    try {
      // Use context.value() (works in both form and non-form contexts).
      // Do NOT use displayValue() here: it throws when the context is form-backed.
      const v = this.context().value();
      return typeof v === 'string' ? v : null;
    } catch {
      return null;
    }
  }

  private normalizeOptions(values: string[]): string[] {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const value of values) {
      if (typeof value !== 'string') continue;
      const trimmed = value.trim();
      if (trimmed.length > 0 && !seen.has(trimmed)) {
        seen.add(trimmed);
        result.push(trimmed);
      }
    }
    return result.sort((a, b) => a.localeCompare(b));
  }

  /**
   * Load possible values from the store, similar to ManyToOneRefComponent.findPossibleReferences().
   * We infer the entity type from the context (element/set type) and collect distinct field values.
   */
  private ensureStoreOptionsLoaded(fieldName: string): void {
    if (this.storeLoadStarted) return;
    this.storeLoadStarted = true;

    const entityType = this.entityTypeName();
    if (!entityType) return;
    if (!StoreSupport.isStoreManagerAvailable()) return;

    try {
      const store = StoreSupport.getStoreManager().getProvider<any>(entityType);
      if (store == null) return;
      firstValueFrom(store.searchEntities(entityType)).then((entities: any[]) => {
        const vals: string[] = [];
        for (const e of entities ?? []) {
          const v = e?.[fieldName];
          if (typeof v === 'string') vals.push(v);
        }
        if (vals.length > 0) {
          this.storeOptions.set(this.normalizeOptions(vals));
          // Refresh suggestions so the dropdown picks up loaded values.
          this.filteredOptions.set(this.allOptions());
        }
      }).catch(() => {
        // ignore - store may not support this entity
      });
    } catch {
      // no provider / store not available
    }
  }

  /**
   * Infer the entity type name from the context hierarchy (element or set context valueType).
   */
  private entityTypeName(): string | null {
    // Element context (parent of this field) usually carries the object type.
    const elementCtx = (this.context() as any).parentContext;
    const elementType = elementCtx?.valueType;
    if (typeof elementType === 'string' && elementType.length > 0 && !elementType.endsWith('[]')) {
      return elementType;
    }

    // Fallback: look for a set context whose valueType is an array type.
    let current: any = this.context();
    for (let i = 0; i < 6 && current; i++) {
      const vt = current.valueType;
      if (typeof vt === 'string' && vt.endsWith('[]')) {
        return vt.slice(0, -2);
      }
      current = current.parentContext;
    }
    return null;
  }

  private findRootForm(group: any): any {
    let current = group;
    while (current?.parent) current = current.parent;
    return current ?? group;
  }

  /** Recursively collect string values for a given field name from an object/array tree. */
  private collectFieldValues(obj: any, fieldName: string, depth = 0): string[] {
    if (obj == null || depth > 6) return [];
    const result: string[] = [];
    if (Array.isArray(obj)) {
      for (const item of obj) {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          const v = item[fieldName];
          if (typeof v === 'string') result.push(v);
        }
        result.push(...this.collectFieldValues(item, fieldName, depth + 1));
      }
      return result;
    }
    if (typeof obj === 'object') {
      for (const key of Object.keys(obj)) {
        const val = obj[key];
        if (val && typeof val === 'object') {
          result.push(...this.collectFieldValues(val, fieldName, depth + 1));
        }
      }
    }
    return result;
  }

  /**
   * Walks up the context hierarchy to find the nearest array value that contains
   * the current item (i.e. the list of objects this field belongs to).
   */
  private findContainingList(): any[] | null {
    // Typical structure: setContext(element) -> elementContext(field) -> this
    // So walk up contexts to find an array value.
    let current: any = this.context();
    for (let i = 0; i < 6 && current; i++) {
      const value = this.readContextValue(current);
      if (Array.isArray(value)) return value;
      current = current.parentContext;
    }
    return null;
  }

  private readContextValue(ctx: any): any {
    if (!ctx) return null;
    try {
      if (typeof ctx.value === 'function') return ctx.value();
    } catch {
      // ignore
    }
    try {
      if (typeof ctx.nonFormValue === 'function') return ctx.nonFormValue();
    } catch {
      // ignore
    }
    return null;
  }

  /** Filters the available options based on the current query. */
  filterOptions(event: AutoCompleteCompleteEvent): void {
    const query = (event.query ?? '').trim().toLowerCase();
    const options = this.allOptions();
    if (!query) {
      this.filteredOptions.set([...options]);
      return;
    }
    this.filteredOptions.set(options.filter(opt => opt.toLowerCase().includes(query)));
  }
}
