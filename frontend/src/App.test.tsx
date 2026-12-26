import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from './App';

describe('CodeFlow AI public experience', () => {
  it('renders the landing page and its main learning call to action', () => {
    render(<MemoryRouter><App /></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/See what your\s*code is thinking\./i);
    expect(screen.getAllByRole('link', { name: /get started/i }).length).toBeGreaterThan(0);
  });
});
