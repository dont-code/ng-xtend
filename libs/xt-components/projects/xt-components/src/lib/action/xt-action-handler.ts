import type { XtContext } from '../xt-context';
import type { XtResolverService } from '../angular/xt-resolver.service';
import type { XtAction } from './xt-action';

/** Result of executing an action on an item */
export type XtActionResult<Type> = {
  status: 'success' | 'error' | 'none';
  warnings?: string[];
  errors?: string[];

  value?: Type | null;
}

/** Defines an action handler that can run actions on items under a given context */
export type XtActionHandler<Type> = {

  /**
   * Runs an action on a item under the context
   * @param context
   * @param actionName
   * @param resolver
   * @param storeMgr
   */
  runAction (context: XtContext<Type>, actionName: string, resolver:XtResolverService, storeMgr?:any): Promise<XtActionResult<Type>>;

  /**
   * Optional: calculates the actions available for the given context.
   * When implemented, `XtResolverService.possibleActions` delegates to this
   * method instead of returning the static action infos registered for the type.
   * @param context - Context containing the value and its root type
   * @param resolver - Resolver service, giving access to registered plugins
   */
  listActions? (context: XtContext<Type>, resolver: XtResolverService): Array<XtAction<Type>>;
}
