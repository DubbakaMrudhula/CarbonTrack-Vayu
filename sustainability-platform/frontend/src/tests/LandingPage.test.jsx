import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import LandingPage from '../pages/LandingPage';

function renderLandingPage() {
  localStorage.clear();
  return render(
    <MemoryRouter initialEntries={['/']}>
      <AuthProvider>
        <LandingPage />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('LandingPage', () => {
  it('renders editorial hero, mission, interactive spec toggle, and smarter tracking cards', () => {
    renderLandingPage();

    expect(screen.getByRole('heading', { name: /let's help/i })).toBeInTheDocument();
    expect(screen.getByText('2.6 Kg')).toBeInTheDocument();
    expect(screen.getByText('950 Kg')).toBeInTheDocument();
    expect(screen.getByText('450 G')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /get started/i })).toHaveAttribute('href', '/register');
    expect(screen.getAllByText('Our Mission').length).toBeGreaterThan(0);
    expect(screen.getByText('Personal Carbon Specification')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /organization hub/i }));
    expect(screen.getByText('Organization Hub Specification')).toBeInTheDocument();

    expect(screen.getByText('Personal 3D Eco-World')).toBeInTheDocument();
    expect(screen.getByText('Vayu City 3D')).toBeInTheDocument();
    expect(screen.getByText('REBOOT EARTH')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /tomorrow/i })).toBeInTheDocument();
    expect(screen.getByText('Vayu Clean Grid Intelligence')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /empowering the future/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /vayu smart mobility ledger/i }));
    expect(screen.getByText('Vayu Smart Mobility Ledger')).toBeInTheDocument();

    expect(screen.getByText('Community Voices')).toBeInTheDocument();
    expect(screen.getAllByText('Ananya Rao').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /share your experience/i })).toHaveAttribute('href', '/login');
  });

  it('links authenticated users straight to dashboard CTA', () => {
    localStorage.setItem('vayu_token', 'mock-jwt-token');
    localStorage.setItem('vayu_user', JSON.stringify({ id: 1, name: 'Asha Sharma', email: 'asha@vayu.test' }));

    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <LandingPage />
        </AuthProvider>
      </MemoryRouter>
    );

    const workspaceLinks = screen.getAllByRole('link', { name: /go to workspace/i });
    expect(workspaceLinks.length).toBeGreaterThan(0);
    expect(workspaceLinks[0]).toHaveAttribute('href', '/dashboard');
  });
});
