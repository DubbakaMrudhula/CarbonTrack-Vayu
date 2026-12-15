import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import WelcomeCardModal from '../components/common/WelcomeCardModal';

describe('WelcomeCardModal', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('shows personalized welcome card after registration and dismisses cleanly', () => {
    localStorage.setItem(
      'vayu.welcomeCard',
      JSON.stringify({ name: 'Asha', role: 'USER', organizationName: '' })
    );

    render(
      <MemoryRouter>
        <WelcomeCardModal />
      </MemoryRouter>
    );

    expect(screen.getByText('Welcome to Vayu')).toBeInTheDocument();
    expect(screen.getByText('Welcome, Asha!')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /log first activity/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /get started/i }));
    expect(localStorage.getItem('vayu.welcomeCard')).toBeNull();
    expect(screen.queryByText('Welcome, Asha!')).not.toBeInTheDocument();
  });

  it('shows organization welcome card for newly registered organization accounts', () => {
    localStorage.setItem(
      'vayu.welcomeCard',
      JSON.stringify({ name: 'Arjun', role: 'ORGANIZATION', organizationName: 'GreenWorks' })
    );

    render(
      <MemoryRouter>
        <WelcomeCardModal />
      </MemoryRouter>
    );

    expect(screen.getByText('Welcome, GreenWorks!')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /invite members/i })).toBeInTheDocument();
  });
});
