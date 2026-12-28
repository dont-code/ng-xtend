import { computed, inject, Injectable, Type } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { XtBaseContext, XtContext } from '../xt-context';
import { XtRegistryResolver } from '../resolver/xt-registry-resolver';
import { XT_REGISTRY_TOKEN, XT_RESOLVER_TOKEN, XT_TYPE_RESOLVER_TOKEN } from './xt-tokens';
import { XtResolvedComponent } from '../xt-resolved-component';
import {
  ManagedDataHandler,
  MappingHelper,
  XtTypeHandler,
  XtTypeInfo,
  xtTypeManager,
  XtTypeResolver,
  XtUpdatableTypeResolver
} from 'xt-type';
import { XtComponentInfo, XtPluginInfo, XtTypeHandlerInfo } from '../plugin/xt-plugin-info';
import { XtResolver } from '../resolver/xt-resolver';
import { XtComponent } from '../xt-component';
import { XtAction } from '../action/xt-action';
import { XtActionHandler, XtActionResult } from '../action/xt-action-handler';
import { XtActionItem } from '../action/xt-action-item';
import { XT_PROJECT_TYPE, XT_PROJECT_TYPE_INFO } from '../definitions/project-definition';
import { IStoreManager, StoreSupport } from '../store/store-support';
import { firstValueFrom, Observable } from 'rxjs';

/**
 * An all in one helper class, enabling manipulation of the context, with data and type associated with it.
 */
@Injectable({
  providedIn: 'root'
})
export class XtResolverService {

  /** Injected plugin registry for component and type registration. */
  pluginRegistry = inject (XT_REGISTRY_TOKEN);

  /** Injected document, used to inject plugin stylesheets in the current page. Optional for non-DOM platforms. */
  protected document = inject (DOCUMENT, {optional:true});

  /** Optional base resolver injected via DI token. */
  protected baseResolver = inject (XT_RESOLVER_TOKEN, {optional:true});
  /** Optional base type resolver injected via DI token. */
  protected baseTypeResolver = inject (XT_TYPE_RESOLVER_TOKEN, {optional:true});

  /** The resolver used to find components for a given context. */
  resolver:XtResolver;
  /** The type resolver for type hierarchy and reference resolution. */
  typeResolver:XtTypeResolver;

  constructor() {
    if (this.baseTypeResolver==null) {
      this.typeResolver = xtTypeManager();
    } else this.typeResolver=this.baseTypeResolver;

    if (this.baseResolver==null) {
      this.resolver=new XtRegistryResolver (this.pluginRegistry, this.typeResolver);
    } else this.resolver=this.baseResolver;

    // The 'project' root type is always available so plugins can contribute
    // action items for the project definition carried by its context value.
    if (this.typeResolver.findType(XT_PROJECT_TYPE) == null) {
      this.registerTypes(XT_PROJECT_TYPE_INFO);
    }
  }

  /**
   * Finds the best matching component for the given context and optional sub-name.
   * @param baseContext - The context to resolve against
   * @param subName - Optional sub-name for nested resolution
   * @returns The resolved component descriptor
   */
  findBestComponent<T> (baseContext: XtContext<T>, subName?:string) : XtResolvedComponent{
    const ret= this.resolver.resolve(baseContext, subName);
    if (ret!=null) return ret;
    else throw new Error ("No components found for this context "+ baseContext.toString());
  }

  /**
   * Resolves the type name for the given context and optional sub-name.
   * @param baseContext - The context to query
   * @param subName - Optional sub-name for nested type resolution
   * @param value - Optional value for type inference
   * @returns The type name, or null/undefined
   */
  findTypeOf<T> (baseContext:XtContext<T>, subName?:string, value?:T): string | null | undefined {
    const ret = this.typeResolver.findTypeName (baseContext.valueType, subName, value);
    return ret;
  }

  /**
   * Finds the type handler for the given context, resolving references if necessary.
   * @param baseContext - The context to query
   * @param subName - Optional sub-name for nested resolution
   * @param value - Optional value for handler inference
   * @returns An object with the type name and its handler
   */
  findTypeHandlerOf<T> (baseContext:XtContext<T>, subName?:string, value?:T): {typeName?:string | null, handler?:XtTypeHandler<any>} {
    let ret:{typeName?:string | null, handler?:XtTypeHandler<any>} = {typeName:undefined, handler:undefined};
    if (baseContext.isReference()){
      ret = this.typeResolver.findTypeHandler(baseContext.reference!.toType, false, undefined, value);
    }else {
      ret = this.typeResolver.findTypeHandler(baseContext.valueType, false, subName, value);
    }
    return ret;
  }

  /**
   * Lists the sub-names defined by the type of the given context.
   * @param baseContext - The context to query
   * @param value - Optional value for type inference
   * @returns An array of sub-name strings
   */
  listSubNamesOf<T> (baseContext:XtContext<T>, value?:T): string[] {
    return this.typeResolver.listSubNames(baseContext.valueType, value);
  }

  /**
   * Lists the sub-names defined by a given value type string.
   * @param valueType - The type string to query
   * @param value - Optional value for type inference
   * @returns An array of sub-name strings
   */
  listSubNamesOfType<T> (valueType:string, value?:T): string[] {
    return this.typeResolver.listSubNames(valueType, value);
  }

  /**
   * Registers a full plugin including its types and type handlers.
   * @param info - The plugin information to register
   */
  registerPlugin (info:XtPluginInfo) {
    this.pluginRegistry.registerPlugin (info);
    this.registerTypes (info.types, info.typeHandlers);
  }

  /**
   * Registers type definitions and optional type handlers with the type resolver.
   * @param types - The type definitions to register
   * @param handlers - Optional type handler definitions
   */
  registerTypes (types:XtTypeInfo|undefined, handlers?:XtTypeHandlerInfo<any>[]): void {
    if ((types !=null) && (this.typeResolver.canUpdate())) {

      for (const newType in types) {
        let handler=this.handlerDefinedFor (newType, handlers);
        if (handler==null) {
          handler = new ManagedDataHandler();
        }
        (this.typeResolver as XtUpdatableTypeResolver).addRootType (newType, types[newType], handler);
      }
    }
  }


  /**
   * Calculates all the possible actions for a given context
   * @param context
   * @param onlyVisible
   */
  possibleActions<T> (context:XtContext<T>, onlyVisible:boolean=true): Array<XtAction<T>> {
    const existingActions = context.listActions();
    if (existingActions!=null) {
      return existingActions;
    }

    if (context.valueType!=null) {
      const actionInfos = this.pluginRegistry.listActionInfos<T>(context.valueType);
      const actions = actionInfos.map((info) => {
        const ret = new XtAction(info.name,info.info, true);
        return ret;
      });
      context.listActions.set(actions);
      return actions;
    }
    return [];
  }

  /**
   * Calculates the action items offered for the given context by delegating to
   * the action item providers registered by plugins for its value type.
   * @param context - Context whose `valueType` and `value` describe the target
   */
  listActionItems<T> (context:XtContext<T>): Array<XtActionItem> {
    return this.pluginRegistry.listActionItems(context);
  }

  /**
   * Convenience method building a context for the given root type and value,
   * then calculating its action items via registered plugins.
   * @param valueType - Root type name, e.g. `XT_PROJECT_TYPE`
   * @param value - Value associated with the type, e.g. the project definition
   */
  listActionItemsFor<T> (valueType:string, value:T): Array<XtActionItem> {
    const context = new XtBaseContext<T>('FULL_VIEW').setDisplayValue(value, valueType);
    return this.listActionItems(context);
  }

  /**
   * Finds the possible action with the given name for the current type, and runs it in the current value.
   * If the action is not possible in this context, try a parent context
   * @param actionName
   */
  async runAction<T> (context: XtContext<T>, actionName:string, storeMgr?:any): Promise<XtActionResult<any>> {
    let handler: XtActionHandler<T> |null = null;
    for (const action of this.possibleActions(context,false)) {
      if (action.name==actionName) {
        const handlerClass=action.info.handlerClass;
          handler=new handlerClass ();
        break;
      }
    }

    if (handler!=null) {
      return handler.runAction(context, actionName, this, storeMgr);
    } else {
      // Couldn't find the handler, let's see if we can have that up the context chain
      if (context.parentContext!=null) {
        return this.runAction(context.parentContext, actionName); // Run the parent without any store indication, as it most probably is different
      } else {
        return Promise.reject("Cannot find action "+actionName+" for context "+this.toString());
      }
    }
  }


  /**
   * Checks if a handler is defined for the given type among the provided handler infos.
   * @param newType - The type to check
   * @param handlers - The handler definitions to search
   * @returns A handler instance or null
   */
  protected handlerDefinedFor(newType: string, handlers: XtTypeHandlerInfo<any>[] | undefined):any {
        for (const handler of handlers ?? []) {
          if (handler.typesHandled.includes(newType)) {
            return new handler.handlerClass ();
          }
        }
        return null;
    }

  /**
   * Gets the resolved component info for a given component type.
   * @param type - The component type class
   * @returns The resolved component descriptor
   */
  getComponentInfo<T>(type: Type<XtComponent<T>>):XtResolvedComponent {
    return XtResolvedComponent.from(this.pluginRegistry.getComponentInfo (type));
  }

  /**
   * Finds the resolved component info for a given component type, returning null if not found.
   * @param type - The component type class
   * @returns The resolved component descriptor or null
   */
  findComponentInfo<T>(type: Type<XtComponent<T>>):XtResolvedComponent|null {
    const ret=this.pluginRegistry.findComponentInfo (type);
    if (ret==null) return null;
    else return XtResolvedComponent.from(ret);
  }

  /** Computed signal that lists all registered components. */
  public listComponents = computed<Array<XtComponentInfo<any>>>(() => {
    return this.pluginRegistry.listComponents();
  });

  /** Computed signal that lists all registered plugins. */
  public listPlugins = computed<Array<XtPluginInfo>>(() => {
    return this.pluginRegistry.listPlugins();
  });

  /**
   * Unregisters a plugin and its components/workflows from the resolver.
   * Types declared by the plugin are intentionally kept (they cannot be removed).
   * @param name - The name of the plugin to remove
   * @returns true if a plugin with that name was registered and removed
   */
  unregisterPlugin (name:string):boolean {
    return this.pluginRegistry.unregisterPlugin(name);
  }

  /**
   * Computes the base url (everything up to the last slash) of a remoteEntry url.
   * Relative css urls declared by a plugin are resolved against that base.
   * @param remoteEntryUrl - the url of the plugin's remoteEntry.json
   */
  protected getPluginBaseUrl (remoteEntryUrl:string):string {
    const lastSlash = remoteEntryUrl.lastIndexOf('/');
    return lastSlash >= 0 ? remoteEntryUrl.substring(0, lastSlash + 1) : remoteEntryUrl + '/';
  }

  /**
   * Computes a stable numeric hash of a string, used to build unique style element ids.
   */
  protected cssHash (s:string):number {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  /**
   * Injects the given stylesheets in the current page, so that a plugin's styles get applied.
   * Absolute urls (http/https/protocol-relative) are used as-is, relative ones are resolved
   * against the plugin's base url. Already injected stylesheets are skipped.
   * @param pluginName - the name of the plugin owning those styles
   * @param baseUrl - the plugin base url, used to resolve relative css urls
   * @param cssUrls - the stylesheet urls declared by the plugin
   * @returns the list of stylesheets actually injected by this call
   */
  loadPluginCss (pluginName:string, baseUrl:string, cssUrls?:string[]):string[] {
    const injected = new Array<string>();
    if (this.document?.head==null) return injected;
    if (!cssUrls || cssUrls.length === 0) return injected;
    const safeName = pluginName.replace(/[^a-zA-Z0-9_-]/g, '_');
    for (const css of cssUrls) {
      try {
        const href = css.startsWith('http://') || css.startsWith('https://') || css.startsWith('//')
          ? css
          : new URL(css, baseUrl).toString();
        const id = `plugin-css-${safeName}-${this.cssHash(href)}`;
        if (this.document.getElementById(id)) continue; // already loaded
        const link = this.document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        link.href = href;
        link.setAttribute('data-plugin', pluginName);
        this.document.head.appendChild(link);
        injected.push(href);
      } catch (e) {
        console.warn(`Failed to load plugin CSS for ${pluginName}: ${css}`, e);
      }
    }
    return injected;
  }

  /**
   * Injects in the current page the stylesheets declared by a registered plugin, if any.
   * Relative urls declared by the plugin are resolved against the given remoteEntry url.
   * @param pluginName - the registered plugin name
   * @param remoteEntryUrl - the url the plugin has been loaded from
   */
  loadPluginCssOf (pluginName:string, remoteEntryUrl:URL|string):string[] {
    const pluginInfo = this.pluginRegistry.pluginRegistry.get(pluginName);
    if (pluginInfo?.cssUrls==null) return [];
    return this.loadPluginCss(pluginName, this.getPluginBaseUrl(remoteEntryUrl.toString()), pluginInfo.cssUrls);
  }

  /**
   * Dynamically load a register a plugin from the given url
   * The plugin must export at least a Register entrypoint that will be called right after loading..
   * Any stylesheet declared by the plugin (XtPluginInfo.cssUrls) is loaded in the current page.
   * @returns the registered plugin name, or null if registration failed.
   * @param module
   */
  registerPluginModule (module: {registerPlugin : (resolver:XtResolverService) => string}, url:URL|string):string|null {

      const pluginName = module.registerPlugin(this);
      if (!pluginName) return null;
      // Transform the configured Uris to real urls
      const pluginConfig=this.pluginRegistry.pluginRegistry.get(pluginName);
      if (pluginConfig?.uriLogo!=null) {
        let urlString = url.toString();
        const lastSlash = urlString.lastIndexOf('/');
        urlString = urlString.substring(0, lastSlash+1)+pluginConfig?.uriLogo;
        pluginConfig.uriLogo=urlString;
      }
      // Apply the stylesheets declared by the plugin, if any
      if (pluginConfig?.cssUrls!=null) {
        this.loadPluginCss(pluginName, this.getPluginBaseUrl(url.toString()), pluginConfig.cssUrls);
      }
      return pluginName;
  }

  /**
   * Based on the type & value of the element, find which property is on its type and returns it's value
   * @param context
   * @param subPropertyType
   * @param value
   */
  findSubPropertyWithType<T> (context: XtContext<T>, subPropertyType:string, value:T): any {
    const subKeys = this.typeResolver.findSubPropertiesWithType (context.valueType, subPropertyType);
    if ((subKeys!=null)&&(subKeys.length==1)) {
      return value[subKeys[0] as keyof T];
    } else if (subKeys.length>1) {
        // Let's pickup the first
      return value[subKeys[0] as keyof T];
    } else {
      return undefined;
    }
  }

  /**
   * Creates a duplicate of an object, using our knowledge on its type given by the context
   * @param context
   * @param value
   */
  safeDuplicate<T> (context: XtContext<T>, value:T): T {

    const typeHandler = this.typeResolver.findTypeHandler(context.valueType, false, undefined, value);

    if (typeHandler.handler!=null) {
      return typeHandler.handler.safeDuplicate (value);
    }
    return structuredClone(value);
  }

  /**
   * Resolves a mapping helper from the context's value type to a target type.
   * @param context - The source context
   * @param targetType - The target type to map to
   * @param value - Optional value for handler inference
   * @returns A MappingHelper if a mapping exists, otherwise undefined
   */
  resolveMappingOf<U, T> (context: XtContext<T>, targetType:string, value?:T): MappingHelper<U, T> | undefined {
    if (context.valueType!=null) {
      const typeHandler = this.typeResolver.findTypeHandler<T>(targetType, false, undefined, value);

      if (typeHandler.handler!=null) {
        const ret = typeHandler.handler.getOrCreateMappingFrom<U>(context.valueType, this.typeResolver);
        if( ret != null) {
          return ret;
        }
      }
    }
    return undefined;
  }

  /**
   * Resolves the referenced value for a context that holds a type reference, using the provided store manager.
   * @param context - The context with a reference to resolve
   * @param storeMgr - The store manager for entity lookup
   * @returns The resolved referenced value(s), or null/undefined
   */
  async resolveReferencedValue<T,U> (context: XtContext<T>, storeMgr: IStoreManager): Promise<U | U[] | null | undefined> {
    if (!context.isReference()) return undefined;
    const ref= context.reference!;
    const storeProvider = storeMgr.getProvider<U> (ref.type);
    if (storeProvider == null) {
      throw new Error ('No Store provider found for type '+ref.type);
    }

    const ret= await firstValueFrom(storeProvider.searchEntities(ref.toType, storeMgr.newStoreCriteria(ref.field as keyof U, context.value(),'=')));
    if (ret.length == 0) return null;
      if (ref.referenceType=='MANY-TO-ONE') {
        if (ret.length > 1) throw new Error('Multiple values for many to one relation between ' + context.valueType + ' and ' + ref.type + ' with value ' + context.value());
        return ret[0];
      } else if (ref.referenceType=='ONE-TO-MANY') {
        return ret;
      }
    return undefined;
  }

  /**
   * Resolves all pending type references in the type resolver.
   */
  resolvePendingReferences () {
    (this.typeResolver as XtUpdatableTypeResolver).resolveAllTypeReferences();
  }

  /**
   * Calculates the values that can be referenced by the reference & value of this context
   * @param context
   */
  findPossibleReferences<T, U> (context:XtContext<T>): Observable<U[]> {
    if (!context.isReference()) throw new Error('Cannot find possible references of this non reference context'+context.toString());
    const reference = context.reference!;
    const store =StoreSupport.getStoreManager().getProviderSafe<U>(reference.toType);
    return store.searchEntities(reference.toType );
  }

/*  async loadAllReferencesForContext<T> (context:XtContext<T>, storeMgr: IStoreManager): Promise<void> {
    const refs  =this.typeResolver.listReferences(context.valueType);
    const promises:Promise<void>[]=[];
    for (const ref of Object.keys(refs)) {
      const subContext= context.subContext(ref, undefined, this.typeResolver);
      promises.push(this.resolveReferencedValue(subContext, storeMgr).then ((value) => {
        subContext.updateReferencedContext(value);
      }));
    }

    if( promises.length>0) {
      return Promise.all(promises).then((values) => {
        context.subReferencesResolved.set(true);
        return;
      });
    } else {
      return Promise.resolve().then (() => {
        context.subReferencesResolved.set(true);
      });
    }

  }
*/

}
