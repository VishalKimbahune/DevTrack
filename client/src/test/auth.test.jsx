import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import App from '../App';
import * as authService from '../services/authService';

vi.mock('../services/authService', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    loginUser: vi.fn(),
    registerUser: vi.fn(),
    fetchCurrentUser: vi.fn(),
  };
});

describe('Frontend Authentication Flow', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/login');
    vi.clearAllMocks();
  });

  it('renders the login form with email, password, and registration link', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Sign in to DevTrack' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create one' })).toHaveAttribute('href', '/register');
  });

  it('renders the registration form when navigating to /register', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('link', { name: 'Create one' }));

    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
    expect(screen.getByLabelText('Full name')).toBeInTheDocument();
    expect(screen.getByLabelText('Email address')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByLabelText('Confirm password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create account' })).toBeInTheDocument();
  });

  it('displays client-side validation errors on login and registration without calling API', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(authService.loginUser).not.toHaveBeenCalled();

    await user.click(screen.getByRole('link', { name: 'Create one' }));
    await user.type(screen.getByLabelText('Full name'), 'A');
    await user.type(screen.getByLabelText('Email address'), 'invalid-email');
    await user.type(screen.getByLabelText('Password'), 'short');
    await user.type(screen.getByLabelText('Confirm password'), 'different');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(screen.getByText('Full name must be at least 2 characters')).toBeInTheDocument();
    expect(screen.getByText('Please enter a valid email address')).toBeInTheDocument();
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
    expect(authService.registerUser).not.toHaveBeenCalled();
  });

  it('shows loading state and backend error message on failed login', async () => {
    const user = userEvent.setup();
    let rejectLogin;
    authService.loginUser.mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          rejectLogin = reject;
        })
    );

    render(<App />);

    await user.type(screen.getByLabelText('Email address'), 'ada@example.com');
    await user.type(screen.getByLabelText('Password'), 'WrongPass123!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    const loadingButton = screen.getByRole('button', { name: 'Signing in...' });
    expect(loadingButton).toBeDisabled();

    rejectLogin({
      response: {
        data: {
          error: {
            code: 'INVALID_CREDENTIALS',
            message: 'Invalid email or password',
          },
        },
      },
    });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid email or password');
    });
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });

  it('completes login, persists token across reload, and supports logout', async () => {
    const user = userEvent.setup();
    const mockUser = {
      id: 'user-1',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      role: 'user',
    };

    authService.loginUser.mockResolvedValue({
      token: 'jwt-token-123',
      user: mockUser,
    });
    authService.fetchCurrentUser.mockResolvedValue(mockUser);

    const { unmount } = render(<App />);

    await user.type(screen.getByLabelText('Email address'), 'ada@example.com');
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Authenticated Workspace' })).toBeInTheDocument();
    });
    expect(window.localStorage.getItem('devtrack_token')).toBe('jwt-token-123');
    expect(screen.getAllByText('Ada Lovelace').length).toBeGreaterThanOrEqual(1);

    // Simulate page refresh
    unmount();
    render(<App />);

    await waitFor(() => {
      expect(authService.fetchCurrentUser).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('heading', { name: 'Authenticated Workspace' })).toBeInTheDocument();
    });

    // Sign out
    await user.click(screen.getAllByRole('button', { name: 'Sign out' })[0]);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Sign in to DevTrack' })).toBeInTheDocument();
    });
    expect(window.localStorage.getItem('devtrack_token')).toBeNull();
  });

  it('syncs active user and role when another tab changes devtrack_token in localStorage', async () => {
    const user = userEvent.setup();
    const managerUser = {
      id: 'mgr-1',
      name: 'Manager One',
      email: 'm1@example.com',
      role: 'MANAGER',
    };
    const employeeUser = {
      id: 'emp-1',
      name: 'Employee One',
      email: 'emp1@example.com',
      role: 'EMPLOYEE',
    };

    authService.loginUser.mockResolvedValue({
      token: 'manager-token',
      user: managerUser,
    });
    authService.fetchCurrentUser.mockResolvedValue(employeeUser);

    render(<App />);

    await user.type(screen.getByLabelText('Email address'), 'm1@example.com');
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(screen.getAllByText('Manager One').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByRole('link', { name: 'Audit Logs' })).toBeInTheDocument();
    });

    window.localStorage.setItem('devtrack_token', 'employee-token');
    window.dispatchEvent(
      new StorageEvent('storage', {
        key: 'devtrack_token',
        oldValue: 'manager-token',
        newValue: 'employee-token',
      })
    );

    await waitFor(() => {
      expect(authService.fetchCurrentUser).toHaveBeenCalledTimes(1);
      expect(screen.getAllByText('Employee One').length).toBeGreaterThanOrEqual(1);
      expect(screen.queryByRole('link', { name: 'Audit Logs' })).not.toBeInTheDocument();
    });
  });
});
