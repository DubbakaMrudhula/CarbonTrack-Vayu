import React from 'react';
import ModeSelectorForm from './ModeSelectorForm';

export const SHOPPING_HELPER_TEXT =
  'Log spend on goods and services here. Food bought at a restaurant belongs under Food. Fuel and electricity belong under Transportation and Electricity and energy. Do not log the same purchase twice.';

export default function ShoppingForm(props) {
  return (
    <ModeSelectorForm
      category="SHOPPING"
      categoryHelperText={SHOPPING_HELPER_TEXT}
      {...props}
    />
  );
}
