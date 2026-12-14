import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Eye, EyeOff, Loader2, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError } from '../services/api';
import { BrandMark } from '../components/ui/BrandMark';

const STUDIO_BACKDROP_URL = '/src/assets/images/auth_architectural_studio_1797155754331.jpg';

interface LoginFormValues {
  email: string;
  password: string;
}

interface RegisterFormValues {
  name: string;
  email: string;
  roleTitle: string;
  password: string;
  confirmPassword: string;
  includeStarterWorkspace: boolean;
}

export function AuthPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  const { login, register: registerAccount } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const loginForm = useForm<LoginFormValues>({
    defaultValues: { email: '', password: '' },
  });

  const registerForm = useForm<RegisterFormValues>({
    defaultValues: {
      name: '',
      email: '',
      roleTitle: 'Software Engineer',
      password: '',
      confirmPassword: '',
      includeStarterWorkspace: true,
    },
  });

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setServerError(null);
  };

  const handleLogin = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      await login(values.email.trim(), values.password);
      showToast('Welcome back to TaskFlow.', 'success');
      navigate('/', { replace: true });
    } catch (error) {
      const { message } = extractApiError(error);
      setServerError(message);
    }
  };

  const handleRegister = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await registerAccount({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        roleTitle: values.roleTitle,
        includeStarterWorkspace: values.includeStarterWorkspace,
      });
      showToast('Workspace ready. Welcome to TaskFlow.', 'success');
      navigate('/', { replace: true });
    } catch (error) {
      const { message, fields } = extractApiError(error);
      setServerError(message);
      if (fields) {
        Object.entries(fields).forEach(([field, msg]) => {
          if (field === 'name' || field === 'email' || field === 'password') {
            registerForm.setError(field, { message: msg });
          }
        });
      }
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 items-stretch bg-[#F8FAFC] dark:bg-[#0B0F17]">
      {/* Editorial Studio Visual Panel */}
      <div className="relative hidden lg:flex lg:col-span-5 flex-col justify-between overflow-hidden bg-slate-900 p-8 xl:p-10 text-white">
        {!imageError && (
          <img
            src={STUDIO_BACKDROP_URL}
            alt="Minimalist studio workspace with natural morning light"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-slate-950/35" />

        <div className="relative z-10 flex items-center gap-2.5">
          <BrandMark className="h-8 w-8 shrink-0" />
          <span className="font-display text-lg font-bold tracking-tight text-white">TaskFlow</span>
        </div>

        <div className="relative z-10 space-y-5 max-w-md">
          <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-white">
            Structured execution for focused engineering teams.
          </h1>
          <p className="text-sm leading-relaxed text-slate-200">
            Organize sprint deliverables, track live completion velocity, and coordinate project
            deadlines from one calm workspace.
          </p>

          <ul className="space-y-2.5 pt-3 border-t border-white/15 text-sm text-slate-100">
            <li className="flex items-center gap-2.5">
              <Check className="h-4 w-4 text-blue-400 shrink-0" />
              <span>Real-time analytics calculated directly from your tasks</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Check className="h-4 w-4 text-blue-400 shrink-0" />
              <span>Drag-and-drop Kanban board persisted to backend REST APIs</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Check className="h-4 w-4 text-blue-400 shrink-0" />
              <span>Private, user-scoped workspaces with bcrypt & JWT security</span>
            </li>
          </ul>
        </div>

        <p className="relative z-10 text-xs text-slate-300">
          TaskFlow Platform · MERN Full-Stack Architecture
        </p>
      </div>

      {/* Authentication Form Panel */}
      <div className="lg:col-span-7 flex flex-col justify-center px-6 py-8 sm:px-10 lg:px-14">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <BrandMark className="h-8 w-8 shrink-0" />
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              TaskFlow
            </span>
          </div>

          <div className="mb-5">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {mode === 'login' ? 'Sign in to TaskFlow' : 'Create your workspace account'}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {mode === 'login'
                ? 'Enter your credentials to access your projects, tasks, and analytics.'
                : 'Set up a private account to organize projects, tasks, and sprint analytics.'}
            </p>
          </div>

          {/* Mode Segmented Switcher */}
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`rounded-md py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`rounded-md py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'register'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Create Account
            </button>
          </div>

          {serverError && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300"
            >
              {serverError}
            </div>
          )}

          {mode === 'login' ? (
            <form
              onSubmit={loginForm.handleSubmit(handleLogin)}
              onChange={() => {
                if (serverError) setServerError(null);
              }}
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    autoFocus
                    placeholder="alex@company.com"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    {...loginForm.register('email', {
                      required: 'Email address is required.',
                      pattern: {
                        value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                        message: 'Please enter a valid email address.',
                      },
                    })}
                  />
                </div>
                {loginForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {loginForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-9 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    {...loginForm.register('password', {
                      required: 'Password is required.',
                    })}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {loginForm.formState.errors.password && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {loginForm.formState.errors.password.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={loginForm.formState.isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {loginForm.formState.isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <p className="text-center text-xs text-slate-500 dark:text-slate-400 pt-1">
                New to TaskFlow?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Create a free workspace account
                </button>
              </p>
            </form>
          ) : (
            <form
              onSubmit={registerForm.handleSubmit(handleRegister)}
              onChange={() => {
                if (serverError) setServerError(null);
              }}
              className="space-y-3.5"
            >
              <div>
                <label
                  htmlFor="reg-name"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Full Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="reg-name"
                    type="text"
                    autoComplete="name"
                    autoFocus
                    placeholder="Alex Rivera"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    {...registerForm.register('name', {
                      required: 'Full name is required.',
                      minLength: { value: 2, message: 'Name must be at least 2 characters.' },
                    })}
                  />
                </div>
                {registerForm.formState.errors.name && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {registerForm.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    placeholder="alex@company.com"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    {...registerForm.register('email', {
                      required: 'Email address is required.',
                      pattern: {
                        value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                        message: 'Please enter a valid email address.',
                      },
                    })}
                  />
                </div>
                {registerForm.formState.errors.email && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {registerForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Min. 8 characters"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-9 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                      {...registerForm.register('password', {
                        required: 'Password is required.',
                        minLength: {
                          value: 8,
                          message: 'At least 8 characters required.',
                        },
                      })}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {registerForm.formState.errors.password && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {registerForm.formState.errors.password.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="reg-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Repeat password"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    {...registerForm.register('confirmPassword', {
                      required: 'Please confirm your password.',
                      validate: (val) =>
                        val === registerForm.getValues('password') || 'Passwords do not match.',
                    })}
                  />
                  {registerForm.formState.errors.confirmPassword && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {registerForm.formState.errors.confirmPassword.message}
                    </p>
                  )}
                </div>
              </div>

              <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-3 cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                  {...registerForm.register('includeStarterWorkspace')}
                />
                <span className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  <strong className="font-semibold text-slate-900 dark:text-slate-100">
                    Initialize with starter sprint tasks
                  </strong>{' '}
                  — creates two projects and seven tasks in your database so charts and Kanban are
                  populated immediately.
                </span>
              </label>

              <button
                type="submit"
                disabled={registerForm.formState.isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {registerForm.formState.isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Creating account...</span>
                  </>
                ) : (
                  <>
                    <span>Create Account</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <p className="text-center text-xs text-slate-500 dark:text-slate-400 pt-1">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Sign in instead
                </button>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
