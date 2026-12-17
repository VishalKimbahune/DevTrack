import { render, screen } from '@testing-library/react';
import App from './App';
import FoundationPage from './pages/FoundationPage';

describe('App routing & foundation shell', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('redirects unauthenticated visitors from root to Sign in page', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Sign in to DevTrack' })).toBeInTheDocument();
  });

  it('renders the FoundationPage component', () => {
    render(<FoundationPage />);
    expect(screen.getByText('DevTrack Development Foundation')).toBeInTheDocument();
  });
});
