import { type FormEvent, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { AuthLayout } from '../layout/AuthLayout';
import { useSubmit } from '../lib/useSubmit';
import { Button } from '../ui/Button';
import { FormMessage } from '../ui/FormMessage';
import { Input } from '../ui/Input';

export function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, fields, message, run } = useSubmit();

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    // On success the PublicOnly guard moves the user on.
    void run(() => login(email, password));
  }

  return (
    <AuthLayout title="Log in" intro="Pick up where you left off: your seats and bookings are waiting.">
      <form noValidate onSubmit={onSubmit} className="flex max-w-sm flex-col gap-5">
        <Input label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={fields.email} />
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fields.password}
        />
        <FormMessage message={message} />
        <Button type="submit" busy={busy} className="w-full">
          Log in
        </Button>
        <p className="text-14 text-ink-2">
          New here?{' '}
          <Link to="/register" className="font-semibold text-ink underline decoration-2 underline-offset-4">
            Create an account
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
