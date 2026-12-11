import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import Site from './Site';
import examples from './examples.json';
vi.mock('./api', () => ({ requestJSON: vi.fn().mockRejectedValue({ response: { status: 401 } }) }));
vi.mock('./Lightfall.jsx', () => ({ default: () => null }));

it('filters immediately, links disease to result and resets every control', () => {
  render(<Site path="/examples/" initialExamples={examples} />);
  const form = screen.getByRole('form', { name: 'Browse examples' });
  const result = within(form).getByLabelText('Result');
  const disease = within(form).getByLabelText('Disease');
  fireEvent.change(disease, { target: { value: 'mycobacteriosis' } });
  expect(result).toHaveValue('unhealthy');
  expect(document.querySelectorAll('.case-card')).toHaveLength(3);
  fireEvent.change(result, { target: { value: 'healthy' } });
  expect(disease).toHaveValue('all');
  expect(disease).toBeDisabled();
  fireEvent.change(within(form).getByLabelText('Search'), { target: { value: 'nonexistent' } });
  expect(screen.getByText('No matching examples')).toBeInTheDocument();
  fireEvent.click(within(form).getByRole('button', { name: 'Reset filters' }));
  expect(document.querySelectorAll('.case-card')).toHaveLength(15);
  expect(disease).toBeEnabled();
});

it('shows invalid confidence next to its field and keeps the last valid results', () => {
  render(<Site path="/examples/" initialExamples={examples} />);
  const confidence = screen.getByLabelText('Minimum confidence (%)');
  fireEvent.change(confidence, { target: { value: '101' } });
  fireEvent.blur(confidence);
  expect(confidence).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByRole('alert')).toHaveTextContent('0 to 100%');
  expect(document.querySelectorAll('.case-card')).toHaveLength(15);
  fireEvent.change(confidence, { target: { value: '100' } });
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('No matching examples')).toBeInTheDocument();
});

it('validates feedback inline, previews it as text and clears a stale preview after editing', () => {
  render(<Site path="/contacts/" />);
  fireEvent.click(screen.getByRole('button', { name: 'Preview message' }));
  expect(screen.getAllByRole('alert')).toHaveLength(3);
  expect(screen.getByLabelText('Your name')).toHaveFocus();
  fireEvent.change(screen.getByLabelText('Your name'), { target: { value: ' Alice ' } });
  fireEvent.change(screen.getByLabelText('Email', { selector: 'input' }), { target: { value: 'alice@example.com' } });
  fireEvent.change(screen.getByLabelText('Message', { selector: 'textarea' }), { target: { value: '<script>hello</script>' } });
  fireEvent.click(screen.getByRole('button', { name: 'Preview message' }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('<script>hello</script>', { selector: 'dd' })).toBeInTheDocument();
  expect(document.querySelector('.message-preview script')).toBeNull();
  expect(screen.getByText('Review your message before sending it.')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Bob' } });
  expect(screen.queryByText('Message preview')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Clear form' }));
  expect(screen.getByLabelText('Your name')).toHaveValue('');
});
