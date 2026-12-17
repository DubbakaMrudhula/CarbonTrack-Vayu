import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Vehicle3DAlert, { detectVehicleType } from '../components/common/Vehicle3DAlert';
import Vehicle3DCanvas from '../components/common/Vehicle3DCanvas';

describe('detectVehicleType helper', () => {
  it('detects train from modeGroup, activityType, or displayName', () => {
    expect(detectVehicleType({ modeGroup: 'Rail and metro' })).toBe('train');
    expect(detectVehicleType({ activityType: 'LOCAL_TRAIN' })).toBe('train');
    expect(detectVehicleType({ activityType: 'METRO' })).toBe('train');
    expect(detectVehicleType({ displayName: 'Intercity Train Express' })).toBe('train');
  });

  it('detects plane from modeGroup, activityType, or displayName', () => {
    expect(detectVehicleType({ modeGroup: 'Air' })).toBe('plane');
    expect(detectVehicleType({ activityType: 'FLIGHT_SHORT_HAUL' })).toBe('plane');
    expect(detectVehicleType({ activityType: 'FLIGHT_LONG_HAUL' })).toBe('plane');
    expect(detectVehicleType({ displayName: 'Domestic Flight' })).toBe('plane');
  });

  it('detects car from modeGroup, activityType, or displayName', () => {
    expect(detectVehicleType({ modeGroup: 'Car (own)' })).toBe('car');
    expect(detectVehicleType({ activityType: 'CAR_PETROL' })).toBe('car');
    expect(detectVehicleType({ activityType: 'CAR_DIESEL' })).toBe('car');
    expect(detectVehicleType({ activityType: 'CAR_ELECTRIC' })).toBe('car');
    expect(detectVehicleType({ displayName: 'Hybrid Car' })).toBe('car');
  });

  it('returns null for unrelated modes', () => {
    expect(detectVehicleType({ modeGroup: 'Electricity', activityType: 'ELECTRICITY_GRID' })).toBeNull();
    expect(detectVehicleType({ modeGroup: 'Food', activityType: 'MEAL_VEG' })).toBeNull();
    expect(detectVehicleType({})).toBeNull();
  });
});

describe('Vehicle3DAlert component', () => {
  it('renders train alert with correct badge, title, and educational eco-tip', () => {
    render(
      <Vehicle3DAlert
        type="train"
        displayName="Local train (suburban)"
        unit="passenger-km"
        factorKgCo2e={0.035}
      />
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/ELECTRIC RAIL IN MOTION/i)).toBeInTheDocument();
    expect(screen.getByText(/Train in Motion: Low-Emission Rail Transit/i)).toBeInTheDocument();
    expect(screen.getByText(/Local train \(suburban\)/i)).toBeInTheDocument();
    expect(screen.getByText(/0.0350 kg CO₂e \/ passenger-km/i)).toBeInTheDocument();
    expect(screen.getByText(/produces up to 80% less CO₂e/i)).toBeInTheDocument();
  });

  it('renders plane alert with aviation badge and flight tip', () => {
    render(
      <Vehicle3DAlert
        type="plane"
        displayName="Short-haul flight"
        unit="km"
        factorKgCo2e={0.1557}
      />
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/AVIATION IN FLIGHT/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Aircraft in Flight/i })).toBeInTheDocument();
    expect(screen.getByText(/Short-haul flight/i)).toBeInTheDocument();
    expect(screen.getByText(/Aviation emissions include high-altitude radiative forcing/i)).toBeInTheDocument();
  });

  it('renders car alert with motor transit badge and road travel tip', () => {
    render(
      <Vehicle3DAlert
        type="car"
        displayName="Petrol car (medium)"
        unit="km"
        factorKgCo2e={0.1705}
      />
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/MOTOR VEHICLE IN MOTION/i)).toBeInTheDocument();
    expect(screen.getByText(/Vehicle on the Road/i)).toBeInTheDocument();
    expect(screen.getByText(/Petrol car \(medium\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Personal road vehicles are a primary driver/i)).toBeInTheDocument();
  });

  it('triggers onDismiss when close button is clicked', () => {
    const onDismissMock = vi.fn();
    render(
      <Vehicle3DAlert
        type="train"
        displayName="Metro"
        onDismiss={onDismissMock}
      />
    );

    const closeBtn = screen.getByRole('button', { name: /Dismiss 3D vehicle alert/i });
    expect(closeBtn).toBeInTheDocument();
    fireEvent.click(closeBtn);
    expect(onDismissMock).toHaveBeenCalledTimes(1);
  });

  it('returns null if vehicle type cannot be resolved', () => {
    const { container } = render(
      <Vehicle3DAlert
        modeGroup="Electricity"
        activityType="SOLAR"
      />
    );
    expect(container.firstChild).toBeNull();
  });
});

describe('Vehicle3DCanvas component', () => {
  it('renders graceful fallback in jsdom environment without throwing', () => {
    render(<Vehicle3DCanvas type="train" />);
    expect(screen.getByRole('img', { name: /3D train visual/i })).toBeInTheDocument();
    expect(screen.getByText(/Train in motion on rails/i)).toBeInTheDocument();
  });

  it('renders graceful fallback for plane and car in jsdom', () => {
    const { rerender } = render(<Vehicle3DCanvas type="plane" />);
    expect(screen.getByText(/Aircraft in flight through clouds/i)).toBeInTheDocument();

    rerender(<Vehicle3DCanvas type="car" />);
    expect(screen.getByText(/Vehicle in motion on road/i)).toBeInTheDocument();
  });
});
