import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  Injector,
  OnDestroy,
  runInInjectionContext,
  signal
} from '@angular/core';
import { XtSimpleComponent } from 'xt-components';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { InputText } from '@openng/optimus-ui/inputtext';
import { Checkbox } from '@openng/optimus-ui/checkbox';
import { InputNumber } from '@openng/optimus-ui/inputnumber';
import { DatePicker } from '@openng/optimus-ui/datepicker';
import { Subscription } from 'rxjs';
import { DatePipe, DecimalPipe } from '@angular/common';

/**
 * Displays / edits primitive types (string, numeric) using text inputs to ensure at least something is managed.
 */
@Component({
  selector: 'xt-default-primitive',
  imports: [
    ReactiveFormsModule,
    InputText,
    Checkbox,
    InputNumber,
    DatePicker,
    DecimalPipe,
    FormsModule,
    DatePipe
  ],
  templateUrl: './default-primitive.component.html',
  styleUrl: './default-primitive.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DefaultPrimitiveComponent extends XtSimpleComponent implements OnDestroy{

  injector = inject(Injector);

  recalculate = signal<boolean> (false);
  valueSubscription: Subscription|null = null;

  /**
   * This function tries to guess the type of value to be handled
   */
  typeOf = computed (() => {
    this.recalculate(); // In case recompute is forced
    if(this.context().valueType == null) {
          // The type has not been set, so let's see if we can guess it from the value
      const val = this.context().value();  // We don't use this.getValue(), as it returns a cached value
      if (val == null) {   // We really can't know the type
        if (this.valueSubscription==null && this.isInForm()) {
          // Let's make sure a change of the value is taken into account
          runInInjectionContext(this.injector, () => {
            const control = this.formGroupIfAny()?.get(this.componentNameInForm());
            if (control != null) {
              this.valueSubscription = control.valueChanges.subscribe({
                next: () => {
                  this.recalculate.update((val) => !val);
                }
              });
            }
          });
        }
        return val;
      } else {
        const ret= typeof val;
        if (ret != 'object') {
          this.context().valueType = typeof val;
          return ret;
        }else if (val instanceof Date) {
          this.context().valueType = 'date';
          return 'date';
        } else {
          throw new Error('Primitive Component used to display a non primitive type '+ret);
        }
      }
    } else {
      return this.context().valueType;
    }
  });

  ngOnDestroy(): void {
    if (this.valueSubscription!=null) {
      this.valueSubscription.unsubscribe();
    }
  }
}
