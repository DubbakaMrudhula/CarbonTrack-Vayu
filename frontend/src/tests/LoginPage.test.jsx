import React from 'react';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import LoginPage from '../pages/LoginPage';

function renderLoginPage() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<div>Forgot Password Route</div>} />
          <Route path="/dashboard" element={<div>Dashboard Landing</div>} />
          <Route path="/register" element={<div>Register Route</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('LoginPage', () => {
  afterEach(() => {
    delete window.google;
    vi.restoreAllMocks();
  });

  it('shows validation errors on empty submit', async () => {
    const user = userEvent.setup();
    renderLoginPage();

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required.')).toBeInTheDocument();
  });

  it('validates invalid email format before calling API', async () => {
    const user = userEvent.setup();
    renderLoginPage();

    await user.type(screen.getByLabelText(/email address/i), 'invalid-email');
    await user.type(screen.getByLabelText(/password/i), 'SecurePass1');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Invalid email format')).toBeInTheDocument();
  });

  it('redirects to /dashboard on successful login', async () => {
    const user = userEvent.setup();
    renderLoginPage();

    await user.type(screen.getByLabelText(/email address/i), 'asha@vayu.test');
    await user.type(screen.getByLabelText(/password/i), 'SecurePass123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Dashboard Landing')).toBeInTheDocument();
    expect(localStorage.getItem('vayu_token')).toBe('mock-jwt-token');
  });

  it('displays server error alert when credentials are invalid', async () => {
    const user = userEvent.setup();
    renderLoginPage();

    await user.type(screen.getByLabelText(/email address/i), 'wrong@vayu.test');
    await user.type(screen.getByLabelText(/password/i), 'WrongPass123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    await waitFor(() => {
      expect(screen.queryByText('Dashboard Landing')).not.toBeInTheDocument();
    });
  });

  it('renders Continue with Google button and signs in via Google token callback', async () => {
    window.google = {
      accounts: {
        oauth2: {
          initTokenClient: vi.fn(({ callback }) => ({
            requestAccessToken: () => callback({ access_token: 'valid-mock-google-token' })
          }))
        }
      }
    };

    const user = userEvent.setup();
    renderLoginPage();

    const googleBtn = screen.getByRole('button', { name: /continue with google/i });
    expect(googleBtn).toBeInTheDocument();

    await user.click(googleBtn);

    expect(await screen.findByText('Dashboard Landing')).toBeInTheDocument();
    expect(localStorage.getItem('vayu_token')).toBe('mock-google-jwt-token');
  });

  it('navigates to /forgot-password when Forgot password link is clicked', async () => {
    const user = userEvent.setup();
    renderLoginPage();

    await user.click(screen.getByRole('link', { name: /forgot password\?/i }));
    expect(await screen.findByText('Forgot Password Route')).toBeInTheDocument();
  });
});

