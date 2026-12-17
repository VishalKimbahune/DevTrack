import { render, screen } from '@testing-library/react';
import App from './App';

describe('App foundation shell', () => {
  it('renders the DevTrack foundation heading', () => {
    render(<App />);
    expect(screen.getByText('DevTrack Development Foundation')).toBeInTheDocument();
  });
});
