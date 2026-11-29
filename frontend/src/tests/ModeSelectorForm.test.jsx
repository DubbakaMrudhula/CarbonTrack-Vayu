import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ModeSelectorForm from '../components/activity/ModeSelectorForm';
import ShoppingForm, { SHOPPING_HELPER_TEXT } from '../components/activity/ShoppingForm';
import FoodForm, { FOOD_HELPER_TEXT } from '../components/activity/FoodForm';

const TRANSPORT_FACTORS = [
  {
    activityType: 'CAR_PETROL',
    displayName: 'Petrol Car',
    category: 'TRANSPORTATION',
    unit: 'km',
    maxQuantity: 5000,
    modeGroup: 'Car (own)',
    sortOrder: 10
  },
  {
    activityType: 'RAIL_LONG_DISTANCE',
    displayName: 'Long-Distance Rail',
    category: 'TRANSPORTATION',
    unit: 'passenger-km',
    maxQuantity: 10000,
    modeGroup: 'Rail and metro',
    sortOrder: 60
  }
];

const SHOPPING_FACTORS = [
  {
    activityType: 'SHOPPING_CLOTHING',
    displayName: 'Clothing (INR)',
    category: 'SHOPPING',
    unit: 'INR',
    maxQuantity: 1000000,
    modeGroup: 'Clothing and footwear',
    sortOrder: 10
  },
  {
    activityType: 'SHOPPING_CLOTHING_USD',
    displayName: 'Clothing (USD)',
    category: 'SHOPPING',
    unit: 'USD',
    maxQuantity: 20000,
    modeGroup: 'Clothing and footwear',
    sortOrder: 11
  }
];

describe('ModeSelectorForm', () => {
  it('groups factors by modeGroup, hides empty groups, and updates unit helper text dynamically', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(true);

    render(
      <ModeSelectorForm
        category="TRANSPORTATION"
        factors={TRANSPORT_FACTORS}
        onSubmit={onSubmit}
      />
    );

    const groupSelect = screen.getByLabelText(/group/i);
    const groupOptions = Array.from(groupSelect.querySelectorAll('option')).map((o) => o.textContent);
    expect(groupOptions).toEqual(['Select group', 'Car (own)', 'Rail and metro']);

    await user.selectOptions(groupSelect, 'Rail and metro');
    expect(screen.getByLabelText(/activity type/i)).toHaveValue('RAIL_LONG_DISTANCE');
    expect(screen.getByText('Distance travelled as a passenger, in km')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/distance \(passenger-km\)/i), '120');
    await user.click(screen.getByRole('button', { name: /log activity/i }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'TRANSPORTATION',
        activityType: 'RAIL_LONG_DISTANCE',
        quantity: 120,
        unit: 'passenger-km'
      })
    );
  });

  it('filters SHOPPING strictly by currency and shows empty state when no types match currency', () => {
    const { rerender } = render(
      <ModeSelectorForm
        category="SHOPPING"
        factors={SHOPPING_FACTORS}
        currency="USD"
        onSubmit={vi.fn()}
      />
    );

    expect(screen.getByLabelText(/spend amount \(USD\)/i)).toBeInTheDocument();

    rerender(
      <ModeSelectorForm
        category="SHOPPING"
        factors={[SHOPPING_FACTORS[0]]}
        currency="USD"
        onSubmit={vi.fn()}
      />
    );

    expect(
      screen.getByText('No activity types are available for this category yet.')
    ).toBeInTheDocument();
  });

  it('pre-populates group, type, and quantity cleanly in edit mode', () => {
    render(
      <ModeSelectorForm
        category="TRANSPORTATION"
        factors={TRANSPORT_FACTORS}
        initialValues={{
          category: 'TRANSPORTATION',
          activityType: 'CAR_PETROL',
          quantity: 42,
          unit: 'km',
          logDate: '2026-11-10',
          notes: 'Drive'
        }}
        submitLabel="Save changes"
        onCancel={vi.fn()}
        onSubmit={vi.fn()}
      />
    );

    expect(screen.getByLabelText(/group/i)).toHaveValue('Car (own)');
    expect(screen.getByLabelText(/activity type/i)).toHaveValue('CAR_PETROL');
    expect(screen.getByLabelText(/distance \(km\)/i)).toHaveValue(42);
  });

  it('filters activity types via search box and shows clear empty state when no match is found', async () => {
    const user = userEvent.setup();
    const testFactors = [
      { activityType: 'POTATOES', displayName: 'Potatoes (kg)', category: 'FOOD', unit: 'kg', modeGroup: 'Produce', sortOrder: 1 },
      { activityType: 'TOMATOES', displayName: 'Tomatoes (kg)', category: 'FOOD', unit: 'kg', modeGroup: 'Produce', sortOrder: 2 },
      { activityType: 'ONIONS', displayName: 'Onions (kg)', category: 'FOOD', unit: 'kg', modeGroup: 'Produce', sortOrder: 3 }
    ];

    render(
      <ModeSelectorForm
        category="FOOD"
        factors={testFactors}
        onSubmit={vi.fn()}
      />
    );

    await user.selectOptions(screen.getByLabelText(/group/i), 'Produce');

    const searchInput = screen.getByLabelText(/search activity/i);
    expect(searchInput).toBeInTheDocument();

    await user.type(searchInput, 'toma');
    const typeSelect = screen.getByLabelText(/activity type/i);
    const options = Array.from(typeSelect.querySelectorAll('option')).map((o) => o.textContent);
    expect(options).toEqual(['Select activity type', 'Tomatoes (kg)']);

    await user.clear(searchInput);
    await user.type(searchInput, 'unknownitem');
    expect(screen.getByText('No activity types match your search.')).toBeInTheDocument();
  });

  it('supports keyboard navigation from search box to select and quantity input', async () => {
    const user = userEvent.setup();
    const testFactors = [
      { activityType: 'POTATOES', displayName: 'Potatoes (kg)', category: 'FOOD', unit: 'kg', modeGroup: 'Produce', sortOrder: 1 },
      { activityType: 'TOMATOES', displayName: 'Tomatoes (kg)', category: 'FOOD', unit: 'kg', modeGroup: 'Produce', sortOrder: 2 }
    ];

    render(
      <ModeSelectorForm
        category="FOOD"
        factors={testFactors}
        onSubmit={vi.fn()}
      />
    );

    await user.selectOptions(screen.getByLabelText(/group/i), 'Produce');
    const searchInput = screen.getByLabelText(/search activity/i);
    await user.type(searchInput, 'pot');

    await user.keyboard('{ArrowDown}');
    const typeSelect = screen.getByLabelText(/activity type/i);
    expect(typeSelect).toHaveFocus();

    await user.keyboard('{Enter}');
    const qtyInput = screen.getByLabelText(/weight \(kg\)/i);
    expect(qtyInput).toHaveFocus();
  });

  it('renders scrollable select with size 8 when group contains more than 12 types', async () => {
    const user = userEvent.setup();
    const manyFactors = Array.from({ length: 14 }, (_, i) => ({
      activityType: `PRODUCE_${i}`,
      displayName: `Produce Item ${i}`,
      category: 'FOOD',
      unit: 'kg',
      modeGroup: 'BigProduce',
      sortOrder: i
    }));

    render(
      <ModeSelectorForm
        category="FOOD"
        factors={manyFactors}
        onSubmit={vi.fn()}
      />
    );

    await user.selectOptions(screen.getByLabelText(/group/i), 'BigProduce');
    const typeSelect = screen.getByLabelText(/activity type/i);
    expect(typeSelect).toHaveAttribute('size', '8');
    expect(typeSelect).toHaveClass('select-scrollable');
  });

  it('renders category helper text under ShoppingForm and FoodForm', () => {
    const { rerender } = render(
      <ShoppingForm
        factors={SHOPPING_FACTORS}
        currency="INR"
        onSubmit={vi.fn()}
      />
    );
    expect(screen.getByText(SHOPPING_HELPER_TEXT)).toBeInTheDocument();

    rerender(
      <FoodForm
        factors={[{ activityType: 'POTATOES', displayName: 'Potatoes (kg)', category: 'FOOD', unit: 'kg', modeGroup: 'Produce', sortOrder: 1 }]}
        onSubmit={vi.fn()}
      />
    );
    expect(screen.getByText(FOOD_HELPER_TEXT)).toBeInTheDocument();
  });
});

