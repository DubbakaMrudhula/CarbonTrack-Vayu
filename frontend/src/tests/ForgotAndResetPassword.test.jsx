import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ForgotPasswordPage from '../pages/ForgotPasswordPage';
import ResetPasswordPage from '../pages/ResetPasswordPage';

describe('ForgotPasswordPage & ResetPasswordPage', () => {
  it('validates email and renders reset instructions + dev preview link', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/forgot-password']}>
        <Routes>
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/login" element={<div>Login Route</div>} />
        </Routes>
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /send reset link/i }));
    expect(await screen.findByText('Email is required')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email address/i), 'asha@vayu.test');
    await user.click(screen.getByRole('button', { name: /send reset link/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/password reset instructions/i);
    const previewLink = await screen.findByRole('link', { name: /open password reset page/i });
    expect(previewLink).toHaveAttribute('href', '/reset-password?token=mock-reset-token');
  });

  it('shows expired link error for invalid token and resets password for valid token', async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <MemoryRouter initialEntries={['/reset-password?token=expired-token']}>
        <Routes>
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/forgot-password" element={<div>Forgot Password Route</div>} />
          <Route path="/login" element={<div>Login Route</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid or has expired/i);
    unmount();

    render(
      <MemoryRouter initialEntries={['/reset-password?token=valid-token']}>
        <Routes>
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/forgot-password" element={<div>Forgot Password Route</div>} />
          <Route path="/login" element={<div>Login Route</div>} />
        </Routes>
      </MemoryRouter>
    );

    const newPwInput = await screen.findByLabelText(/^new password/i);
    await user.type(newPwInput, 'UpdatedPass123');
    await user.type(screen.getByLabelText(/confirm new password/i), 'UpdatedPass123');
    await user.click(screen.getByRole('button', { name: /update password/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/your password has been reset/i);
    expect(screen.getByRole('link', { name: /sign in with new password/i })).toBeInTheDocument();
  });
});
