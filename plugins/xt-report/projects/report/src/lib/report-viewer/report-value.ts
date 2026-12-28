import { XtTypeHandler, XtTypeHierarchyResolver, xtTypeManager } from 'xt-type';

/** True for non-primitive object values (excluding Date and arrays). */
export function isComplexValue(value: unknown): value is Record<string, any> {
  return (
    value != null &&
    typeof value === 'object' &&
    !(value instanceof Date) &&
    !Array.isArray(value)
  );
}

/**
 * Resolves the xt-type name for a value.
 *
 * Uses the explicitly configured type name when given; otherwise discovers a
 * registered complex type whose handler can calculate a number from the value
 * via `AbstractTypeHandler.numberToCalculate()`.
 */
export function resolvedTypeName(value: unknown, typeName?: string): string | undefined {
  const manager = xtTypeManager() as XtTypeHierarchyResolver;
  if (typeName != null && manager.findTypeHandler(typeName)?.handler != null) {
    return typeName;
  }
  if (!isComplexValue(value)) return undefined;
  for (const hierarchy of manager.types.values()) {
    const handler = hierarchy.handler;
    if (handler == null) continue;
    if (isFiniteNumber(handler.numberToCalculate(value))) return hierarchy.type;
  }
  return undefined;
}

/**
 * Resolves the xt-type handler for a value.
 *
 * Uses the explicitly configured type name when given; otherwise discovers a
 * registered complex-type handler able to calculate a number from the value.
 */
export function typeHandlerFor(
  value: unknown,
  typeName?: string,
): XtTypeHandler<any> | undefined {
  const name = resolvedTypeName(value, typeName);
  return name != null ? xtTypeManager().findTypeHandler(name)?.handler : undefined;
}

/**
 * Extracts the number used for sorting, grouping, aggregation and charts.
 *
 * For complex values defined in xt-type, this delegates to the type handler's
 * `numberToCalculate()` function (e.g. `MoneyAmountHandler` returns `amount`).
 */
export function numberForCalculation(value: unknown, typeName?: string): number | undefined {
  if (value == null) return undefined;
  const handler = typeHandlerFor(value, typeName);
  if (handler != null) {
    const calculated = handler.numberToCalculate(value as any);
    if (isFiniteNumber(calculated)) return calculated;
    if (typeof calculated === 'string' && isFiniteNumber(Number(calculated))) {
      return Number(calculated);
    }
    if (isComplexValue(value)) return undefined;
  }
  if (isComplexValue(value)) return undefined;
  const numeric = Number(value);
  return isFiniteNumber(numeric) ? numeric : undefined;
}

/**
 * Rebuilds a complex value whose numeric field holds the computed `calculated`
 * number (e.g. Sum or Average of `MoneyAmount` values), so the aggregate can be
 * displayed by the same `<xt-render-sub>` component as the individual values.
 *
 * Returns `calculated` unchanged for primitive values or when the numeric field
 * cannot be determined.
 */
export function aggregateComplexValue(
  sample: unknown,
  calculated: number,
  typeName?: string,
): unknown {
  if (!isComplexValue(sample)) return calculated;
  const name = resolvedTypeName(sample, typeName);
  if (name == null) return calculated;

  let numericField = (xtTypeManager() as XtTypeHierarchyResolver).getType(name)?.numericField;
  if (numericField == null) {
    const handler = xtTypeManager().findTypeHandler(name)?.handler;
    const numeric = handler?.numberToCalculate(sample as any);
    if (typeof numeric === 'number') {
      numericField = Object.keys(sample).find(
        (key) => typeof sample[key] === 'number' && sample[key] === numeric,
      );
    }
  }
  if (numericField == null) return calculated;
  return { ...sample, [numericField]: calculated };
}

/** Returns a display-friendly value for complex types via their type handler. */
export function displayForReport(value: unknown, typeName?: string): unknown {
  if (!isComplexValue(value)) return value;
  const handler = typeHandlerFor(value, typeName);
  if (handler != null) {
    const display = handler.stringToDisplay(value);
    if (display != null) return display;
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/** Resolves the xt-type name of a field from the entity's registered type. */
export function fieldTypeName(
  sourceType: string | undefined,
  field: string,
): string | undefined {
  if (sourceType == null) return undefined;
  const child = (xtTypeManager() as XtTypeHierarchyResolver).getType(sourceType)?.children?.[field];
  if (child == null) return undefined;
  if (typeof child === 'string') return child;
  if ('toType' in child) return child.toType;
  if ('type' in child) return (child as { type?: string }).type;
  return undefined;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}
