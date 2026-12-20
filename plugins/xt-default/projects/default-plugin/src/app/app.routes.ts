import { Routes } from '@angular/router';
import { TestComponent } from './test-component/test.component';
import { TestObjectComponent } from './test-object/test-object.component';
import { TestObjectSetComponent } from './test-object-set/test-object-set.component';
import { TestCategoryComponent } from './test-category/test-category.component';

export const routes: Routes = [{
  path:'', component:TestComponent
},{
  path:'object', component:TestObjectComponent
},{
  path:'set', component:TestObjectSetComponent
},{
  path:'category', component:TestCategoryComponent
}];
