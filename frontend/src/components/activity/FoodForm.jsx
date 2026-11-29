import React from 'react';
import ModeSelectorForm from './ModeSelectorForm';

export const FOOD_HELPER_TEXT =
  'Choose Meals for a prepared dish, or Ingredients for items you buy by weight or volume. Do not log the same food twice.';

export default function FoodForm(props) {
  return (
    <ModeSelectorForm
      category="FOOD"
      categoryHelperText={FOOD_HELPER_TEXT}
      {...props}
    />
  );
}
