import { ChangeDetectionStrategy, Component, computed, model, output, Signal } from '@angular/core';
import { XtContext, XtRenderSubComponent } from 'xt-components';
import { TableModule } from '@openng/optimus-ui/table';
import { SortEvent } from '@openng/optimus-ui/api';
import { isTypeReference, XtTypeHandler, XtTypeHierarchy, XtTypeReference } from 'xt-type';
import { ObjectSetBase } from './object-set-base';

/**
 * Table-based (default) object-set component.
 *
 * Renders a collection of items as a PrimeNG Table with:
 * - One column per sub-field of the element type.
 * - Single-selection via pSelectableRow.
 * - Dynamic sub-context resolution for inline editing of nested fields.
 */
@Component({
  selector: 'lib-default-object-set',
  imports: [XtRenderSubComponent, TableModule],
  templateUrl: './default-object-set.component.html',
  styleUrl: './default-object-set.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DefaultObjectSetComponent<T> extends ObjectSetBase<T> {
  override selected = model<any>();
  protected override valueSelectedAsOutput = output<any>();

  /** Debug toggle that flips on each render to force change detection. */
  debugValue=false;

  /** Debug signal (read in templates to trigger expression re-evaluation). */
  debugSelectedElement:Signal<boolean> = computed<boolean>(() => {
    this.debugValue=!this.debugValue;
    return this.debugValue;
  });

  /** Names of the sub-fields that form the table columns. */
  subNames = computed(() => {
    const ret = this.resolverService.listSubNamesOf(this.context(), this.valueSet());
    return ret;
  });

  /** Sub-fields that can be sorted, based on their type handler (or the primitive type when no handler is registered). */
  sortableSubNames = computed<Set<string>>(() => {
    const sortable = new Set<string>();
    for (const subName of this.subNames()) {
      if (this.isSubFieldTypeSortable(subName)) {
        sortable.add(subName);
      }
    }
    return sortable;
  });

  /**
   * Handles table sorting. Uses the type handler's compareTo when available,
   * so complex types (e.g. money-amount) can be sorted by their semantic value.
   */
  onSort(event: SortEvent): void {
    const field = event.field as string | undefined;
    const order = event.order ?? 1;
    const data = event.data as T[] | undefined;
    if (!field || !data) return;

    const handler = this.subFieldTypeHandler(field);

    data.sort((row1: any, row2: any) => {
      const value1 = row1?.[field];
      const value2 = row2?.[field];

      let result = 0;
      if (handler?.isSortable()) {
        result = handler.compareTo(value1, value2);
      } else {
        result = this.compareValues(value1, value2);
      }

      return order * result;
    });
  }

  /**
   * Default comparison for values without a sortable handler.
   * Handles nulls, dates, numbers and strings.
   */
  private compareValues(value1: any, value2: any): number {
    if (value1 == null) return value2 == null ? 0 : -1;
    if (value2 == null) return 1;

    if (value1 instanceof Date || value2 instanceof Date) {
      const t1 = value1 instanceof Date ? value1.getTime() : Date.parse(String(value1));
      const t2 = value2 instanceof Date ? value2.getTime() : Date.parse(String(value2));
      return (isNaN(t1) ? 0 : t1) - (isNaN(t2) ? 0 : t2);
    }

    if (typeof value1 === 'number' && typeof value2 === 'number') {
      return value1 - value2;
    }
    if (typeof value1 === 'boolean' && typeof value2 === 'boolean') {
      return (value1 ? 1 : 0) - (value2 ? 1 : 0);
    }
    return String(value1).localeCompare(String(value2));
  }

  /**
   * Resolves the type name of a sub-field, either from the registered type definition or by
   * inferring it from the first value when no type information is available.
   * @param subName - The sub-field name to resolve
   * @returns The type name, or null when it cannot be determined or is a reference
   */
  private subFieldTypeName(subName: string): string | null | undefined {
    const typeResolver = this.resolverService.typeResolver;
    const values = this.valueSet();
    const firstElement = (Array.isArray(values) && values.length > 0) ? values[0] : null;

    let subType: XtTypeReference | XtTypeHierarchy | null | undefined = null;
    try {
      subType = typeResolver.findType(this.context().valueType, subName, firstElement);
    } catch {
      subType = null;
    }
    if (subType != null) {
      if (isTypeReference(subType)) {
        return null;
      }
      return (subType as XtTypeHierarchy).type;
    }

    if (firstElement == null) {
      return null;
    }
    return typeResolver.findPrimitiveType((firstElement as any)[subName])?.type;
  }

  /**
   * Resolves the type handler of a sub-field, if the sub-field type is registered in the resolver.
   * @param subName - The sub-field name to resolve
   * @returns The type handler, or undefined when the sub-field type has no registered handler
   */
  private subFieldTypeHandler(subName: string): XtTypeHandler<any> | undefined {
    const typeResolver = this.resolverService.typeResolver;
    const values = this.valueSet();
    const firstElement = (Array.isArray(values) && values.length > 0) ? values[0] : null;
    try {
      const found = typeResolver.findTypeHandler(this.context().valueType, false, subName, firstElement);
      return found.handler;
    } catch {
      return undefined;
    }
  }

  /**
   * Checks whether the sub-field type can be sorted, using the type handler when one is registered.
   * @param subName - The sub-field name to check
   * @returns True if the sub-field can be sorted
   */
  private isSubFieldTypeSortable(subName: string): boolean {
    const typeResolver = this.resolverService.typeResolver;
    const typeName = this.subFieldTypeName(subName);
    if (typeName == null) return false;
    const handler = this.subFieldTypeHandler(subName);
    if (handler != null) return handler.isSortable();
    // No handler registered for this type, fall back to the primitive types
    return typeResolver.isPrimitiveType(typeName);
  }

  /** Builds an XtContext for a specific row element so its sub-fields can be rendered inline. */
  elementSetContext(elementIndex: number): XtContext<any> {
    this.formGroupIfAny();

    const ret= this.context().elementSetContext(elementIndex);
    return ret;
  }

  /**
   * Builds an XtContext for the given rendered row element.
   *
   * The element is resolved by identity inside the current value set rather than by the
   * row's display index, because sorting may reorder the rows PrimeNG renders (it sorts a
   * copy of the value array) while the underlying context value keeps its own order.
   * @param element - The row element currently rendered by the table.
   * @param fallbackIndex - Display index used if the element is not found in the value set.
   */
  elementSetContextFor(element: T, fallbackIndex: number): XtContext<any> {
    const index = this.valueSet().indexOf(element);
    return this.elementSetContext(index >= 0 ? index : fallbackIndex);
  }

  /** Resolves a sub-context within a row for the given field name. */
  subElementContextForName(subElementContext: XtContext<any>, subName: string, subType?: string): XtContext<any> {
    return subElementContext.subContext(subName, subType, this.resolverService?.typeResolver);
  }
}
