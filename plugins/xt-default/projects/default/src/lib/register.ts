import { XT_PROJECT_TYPE, XtPluginRegistry, XtResolverService } from 'xt-components';
import { DefaultPrimitiveComponent } from './primitive/default-primitive.component';
import { DefaultObjectComponent } from './object/default-object.component';
import { DefaultObjectSetComponent } from './object-set/default-object-set.component';
import { ManyToOneRefComponent } from './reference/many-to-one-ref.component';
import { DefaultCategoryComponent } from './category/default-category.component';
import { calculateProjectActionItems } from './project-action-items';

export function registerDefaultPlugin (resolverService:XtResolverService):boolean {
  const pluginName = "Plugin Default";
  console.info ('Registering ' +pluginName);
    resolverService.registerPlugin ({
        name:'PluginDefault',
        components: [
            {
              componentName:'DefaultPrimitive',
              componentClass:DefaultPrimitiveComponent,
              typesHandled: [XtPluginRegistry.ANY_PRIMITIVE_TYPE, 'string', 'number', 'boolean', 'date', 'time', 'date-time'],
            },{
              componentName:'DefaultCategory',
              componentClass:DefaultCategoryComponent,
              typesHandled: ['category'],
            },{
            componentName:'DefaultObject',
            componentClass:DefaultObjectComponent,
            typesHandled: [XtPluginRegistry.ANY_OBJECT_TYPE]
          },{
            componentName:'DefaultObjectSet',
            componentClass:DefaultObjectSetComponent,
            typesHandled: [XtPluginRegistry.ANY_OBJECT_SET],
            outputs: ['valueSelected']
          },{
            componentName:'ManyToOneReference',
            componentClass:ManyToOneRefComponent,
            typesHandled: [XtPluginRegistry.ANY_SINGLE_REFERENCE]
          }
        ],
      types: {
          category: "string"
      },
      actionItems: [{
          typesHandled: [XT_PROJECT_TYPE],
          getActionItems: (context) => calculateProjectActionItems(context, resolverService)
      }]

    });
    return true;
}
