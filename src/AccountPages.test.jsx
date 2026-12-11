import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { AuthPage, HistoryPage } from './AccountPages';
import { requestJSON } from './api';
import Site from './Site';
vi.mock('./Lightfall', () => ({ default: () => null }));
vi.mock('./api', () => ({ requestJSON: vi.fn(), apiUrl: () => '/api' }));
beforeEach(() => { requestJSON.mockReset(); });

it('validates registration and focuses the first invalid field without a request', () => {
  render(<AuthPage register />);
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
  expect(screen.getAllByRole('alert')).toHaveLength(3);
  expect(screen.getByLabelText('Your name')).toHaveFocus();
  expect(requestJSON).not.toHaveBeenCalled();
});

it('shows rejected credentials inline and keeps the login form usable', async () => {
  requestJSON.mockRejectedValue({ response: { status: 401, data: { detail: 'Email or password is incorrect.' } } });
  render(<AuthPage />);
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'alex@example.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong-password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.');
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
});

it('keeps private history behind sign-in without requesting another user’s records', () => {
  render(<HistoryPage user={null} userLoading={false} />);
  expect(screen.getByText('Your analyses are private')).toBeInTheDocument();
  expect(requestJSON).not.toHaveBeenCalled();
});

it('renders history returned by the API', async () => {
  requestJSON.mockResolvedValue([{ id: '16', filename: 'tank.jpg', created_at: '2026-12-11T12:00:00Z', detections: [{ classification_class: 'healthy' }] }]);
  render(<HistoryPage user={{ name: 'Alex', email: 'alex@example.com' }} userLoading={false} />);
  expect(await screen.findByRole('heading', { name: 'tank.jpg' })).toBeInTheDocument();
  expect(requestJSON).toHaveBeenCalledWith('/history', expect.objectContaining({ signal: expect.anything() }));
  expect(screen.getByRole('link', { name: /Open saved analysis/ })).toHaveAttribute('href', '/history/16/');
});

it('sends validated feedback and shows the server receipt', async () => {
  requestJSON.mockImplementation((path) => path === '/feedback' ? Promise.resolve({ id: 8 }) : Promise.reject({ response: { status: 401 } }));
  render(<Site path="/contacts/" />);
  fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Alex' } });
  fireEvent.change(screen.getByLabelText('Email', { selector: 'input' }), { target: { value: 'alex@example.com' } });
  fireEvent.change(screen.getByLabelText('Message', { selector: 'textarea' }), { target: { value: 'Can you explain my result?' } });
  fireEvent.click(screen.getByRole('button', { name: 'Preview message' }));
  fireEvent.click(screen.getByRole('button', { name: 'Send message', exact: true }));
  expect(await screen.findByText('Message received. Reference #8.')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Send message', exact: true })).not.toBeInTheDocument());
  expect(requestJSON).toHaveBeenCalledWith('/feedback', { method: 'POST', json: { name: 'Alex', email: 'alex@example.com', message: 'Can you explain my result?' } });
});
