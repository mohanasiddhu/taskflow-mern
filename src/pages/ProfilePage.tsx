import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError, userApi } from '../services/api';

const DEFAULT_AVATAR_URL = '/src/assets/images/avatar_default_engineer_1797155756527.jpg';

interface ProfileFormValues {
  name: string;
  roleTitle: string;
  bio: string;
  avatarPreference: 'photo' | 'initials';
}

interface PasswordFormValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export function ProfilePage() {
  const { user, updateUserState, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [avatarError, setAvatarError] = useState(false);

  const profileForm = useForm<ProfileFormValues>({
    defaultValues: {
      name: user?.name || '',
      roleTitle: user?.roleTitle || '',
      bio: user?.bio || '',
      avatarPreference: user?.avatarPreference || 'initials',
    },
  });

  const passwordForm = useForm<PasswordFormValues>({
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  useEffect(() => {
    if (!user) return;
    profileForm.reset({
      name: user.name,
      roleTitle: user.roleTitle || '',
      bio: user.bio || '',
      avatarPreference: user.avatarPreference || 'initials',
    });
  }, [user, profileForm]);

  const avatarPreference = profileForm.watch('avatarPreference');

  const handleProfileSave = async (values: ProfileFormValues) => {
    try {
      const updated = await userApi.updateProfile({
        name: values.name.trim(),
        roleTitle: values.roleTitle.trim(),
        bio: values.bio.trim(),
        avatarPreference: values.avatarPreference,
      });
      updateUserState(updated);
      showToast('Profile information updated.', 'success');
    } catch (err) {
      showToast(extractApiError(err).message, 'error');
    }
  };

  const handlePasswordChange = async (values: PasswordFormValues) => {
    try {
      await userApi.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      passwordForm.reset();
      showToast('Password changed securely.', 'success');
    } catch (err) {
      const { message, fields } = extractApiError(err);
      showToast(message, 'error');
      if (fields?.currentPassword) {
        passwordForm.setError('currentPassword', { message: fields.currentPassword });
      }
      if (fields?.newPassword) {
        passwordForm.setError('newPassword', { message: fields.newPassword });
      }
    }
  };

  const handleLogout = () => {
    logout();
    showToast('Signed out successfully.', 'info');
    navigate('/auth');
  };

  const joinedFormatted = user?.createdAt
    ? new Intl.DateTimeFormat('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      }).format(new Date(user.createdAt))
    : '';

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Profile & Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage your account details, display preferences, and password security.
        </p>
      </div>

      {/* Profile Form */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="border-b border-slate-100 dark:border-slate-800 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Account Information
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Member since <span className="font-mono tabular-nums">{joinedFormatted}</span> ·{' '}
            {user?.email}
          </p>
        </div>

        <form onSubmit={profileForm.handleSubmit(handleProfileSave)} className="p-6 space-y-5">
          {/* Avatar preference */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-2 border-b border-slate-100 dark:border-slate-800">
            {avatarPreference === 'photo' && !avatarError ? (
              <img
                src={DEFAULT_AVATAR_URL}
                alt={user?.name || 'Profile portrait'}
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="h-14 w-14 rounded-full object-cover border border-slate-200 dark:border-slate-700"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-900 dark:bg-blue-600 text-lg font-semibold text-white">
                {(user?.name || 'U')
                  .split(/\s+/)
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
            )}

            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Avatar Display Style
              </p>
              <div className="mt-2 inline-flex rounded-lg bg-slate-100 dark:bg-slate-950 p-1">
                <button
                  type="button"
                  onClick={() => profileForm.setValue('avatarPreference', 'initials')}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    avatarPreference === 'initials'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Monogram Initials
                </button>
                <button
                  type="button"
                  onClick={() => profileForm.setValue('avatarPreference', 'photo')}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    avatarPreference === 'photo'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Studio Portrait
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="profile-name"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                {...profileForm.register('name', {
                  required: 'Name is required.',
                  minLength: { value: 2, message: 'At least 2 characters required.' },
                })}
              />
              {profileForm.formState.errors.name && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {profileForm.formState.errors.name.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="profile-role"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Role Title
              </label>
              <input
                id="profile-role"
                type="text"
                placeholder="e.g., Software Developer Intern"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                {...profileForm.register('roleTitle', {
                  maxLength: { value: 80, message: 'Max 80 characters.' },
                })}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="profile-bio"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Bio & Focus Areas
            </label>
            <textarea
              id="profile-bio"
              rows={3}
              placeholder="Briefly describe your current engineering focus or sprint responsibilities..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-none"
              {...profileForm.register('bio', {
                maxLength: { value: 300, message: 'Bio cannot exceed 300 characters.' },
              })}
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={profileForm.formState.isSubmitting}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {profileForm.formState.isSubmitting ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </section>

      {/* Change Password */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-slate-800 px-6 py-4">
          <ShieldCheck className="h-4.5 w-4.5 text-blue-600 dark:text-blue-400" />
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Change Password
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Passwords are salted and hashed with bcrypt before storage.
            </p>
          </div>
        </div>

        <form onSubmit={passwordForm.handleSubmit(handlePasswordChange)} className="p-6 space-y-4">
          <div>
            <label
              htmlFor="current-password"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Current Password
            </label>
            <input
              id="current-password"
              type="password"
              autoComplete="current-password"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              {...passwordForm.register('currentPassword', {
                required: 'Current password is required.',
              })}
            />
            {passwordForm.formState.errors.currentPassword && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {passwordForm.formState.errors.currentPassword.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="new-password"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                New Password
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                placeholder="Min. 8 characters"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                {...passwordForm.register('newPassword', {
                  required: 'New password is required.',
                  minLength: { value: 8, message: 'Must be at least 8 characters.' },
                })}
              />
              {passwordForm.formState.errors.newPassword && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {passwordForm.formState.errors.newPassword.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="confirm-new-password"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Confirm New Password
              </label>
              <input
                id="confirm-new-password"
                type="password"
                autoComplete="new-password"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                {...passwordForm.register('confirmPassword', {
                  required: 'Please confirm your new password.',
                  validate: (val) =>
                    val === passwordForm.getValues('newPassword') || 'Passwords do not match.',
                })}
              />
              {passwordForm.formState.errors.confirmPassword && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {passwordForm.formState.errors.confirmPassword.message}
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={passwordForm.formState.isSubmitting}
              className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {passwordForm.formState.isSubmitting ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </section>

      {/* Session Sign Out */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Active Session
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Clear your in-memory JWT session and return to the sign-in screen.
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 dark:border-red-900/60 px-4 py-2 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors whitespace-nowrap shrink-0"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </section>
    </div>
  );
}
