import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Sparkline from '../components/common/Sparkline';
import CategoryShareBars from '../components/analytics/CategoryShareBars';
import CategorySummary from '../components/dashboard/CategorySummary';
import ModeComparisonChart from '../components/planner/ModeComparisonChart';
import StreakGrid from '../components/analytics/StreakGrid';
import ProgressTrack from '../components/common/ProgressTrack';

describe('Graph and Chart X/Y Axis Criteria Labels', () => {
  it('renders explicit X and Y axis criteria on Sparkline', () => {
    render(
      <Sparkline
        data={[
          { periodKey: '2026-11-24', totalKgCo2e: 4.5 },
          { periodKey: '2026-11-25', totalKgCo2e: 8.2 }
        ]}
        granularity="DAILY"
        width={380}
        height={130}
      />
    );

    const legend = screen.getByLabelText(/Chart axes: X-axis is Date \(Daily\); Y-axis is Emissions \(kg CO2e\)/i);
    expect(legend).toHaveTextContent('X-axis: Date (Daily)');
    expect(legend).toHaveTextContent('Y-axis: Emissions (kg CO2e)');
    expect(screen.getByText('2026-11-24')).toBeInTheDocument();
    expect(screen.getByText('2026-11-25')).toBeInTheDocument();
  });

  it('renders explicit X and Y axis criteria on CategoryShareBars and CategorySummary', () => {
    render(
      <div>
        <CategoryShareBars
          categories={{ TRANSPORTATION: 20, ELECTRICITY: 10, FOOD: 5, SHOPPING: 5 }}
          totalKg={40}
        />
        <CategorySummary
          categoryTotals={[
            { category: 'TRANSPORTATION', totalEmissionKgCo2e: 20 },
            { category: 'ELECTRICITY', totalEmissionKgCo2e: 10 }
          ]}
        />
      </div>
    );

    expect(screen.getByText(/Share of total emissions \(% and kg CO2e\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Emissions share \(%\) & amount \(kg CO2e\)/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Activity category/i)).toHaveLength(2);
  });

  it('renders explicit X and Y axis criteria on ModeComparisonChart', () => {
    render(
      <MemoryRouter>
        <ModeComparisonChart
          distance={15}
          unit="km"
          rows={[
            {
              activityType: 'METRO',
              displayName: 'Metro',
              unit: 'km',
              emissionKgCo2e: 0.45,
              differenceFromLowestKg: 0
            },
            {
              activityType: 'CAR_PETROL',
              displayName: 'Petrol Car',
              unit: 'km',
              emissionKgCo2e: 2.55,
              differenceFromLowestKg: 2.1
            }
          ]}
        />
      </MemoryRouter>
    );

    expect(screen.getByText(/Emissions for 15 km \(kg CO2e\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Mode \/ activity options \(ranked lowest to highest\)/i)).toBeInTheDocument();
  });

  it('renders explicit X and Y axis criteria on StreakGrid and ProgressTrack', () => {
    render(
      <div>
        <StreakGrid breakdown={Array(28).fill(false)} currentStreak={1} longestStreak={3} />
        <ProgressTrack
          periodDays={30}
          daysElapsed={5}
          actualTotal={40}
          expectedTotal={45}
          allowanceTotal={270}
        />
      </div>
    );

    expect(screen.getByText(/Day of week \(Monday - Sunday\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Rolling 4-week timeline \(28 days\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Cumulative emissions \(0 - 338 kg CO2e\) vs goal timeline \(Day 1 - Day 30\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Goal series \(Actual vs Expected & Allowance\)/i)).toBeInTheDocument();
  });
});
