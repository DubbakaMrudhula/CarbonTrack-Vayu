import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from './mocks/server';
import VayuChatbot from '../components/common/VayuChatbot';

const BASE_URL = 'http://localhost:8080/api';

describe('VayuChatbot', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('opens chat drawer, sends prompt to /api/chat, and renders Gemini reply and follow-up chips', async () => {
    let capturedBody = null;
    server.use(
      http.post(`${BASE_URL}/chat`, async ({ request }) => {
        capturedBody = await request.json();
        return HttpResponse.json({
          reply: 'Switching two car trips to metro saves about 4.1 kg CO2e weekly.',
          aiPowered: true,
          suggestions: ['How do goals and badges work?']
        });
      })
    );

    const user = userEvent.setup();
    render(<VayuChatbot />);

    await user.click(screen.getByRole('button', { name: /open vayu ai assistant/i }));
    expect(screen.getByRole('dialog', { name: /vayu eco-coach chatbot/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/chat message/i), 'How can I lower commute emissions?');
    await user.click(screen.getByRole('button', { name: /^send$/i }));

    expect(
      await screen.findByText('Switching two car trips to metro saves about 4.1 kg CO2e weekly.')
    ).toBeInTheDocument();
    expect(capturedBody.message).toBe('How can I lower commute emissions?');
    expect(screen.getByRole('button', { name: 'How do goals and badges work?' })).toBeInTheDocument();
  });
});
