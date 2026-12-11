import { type FormEvent, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { AuthLayout } from '../layout/AuthLayout';
import { useSubmit } from '../lib/useSubmit';
import { Button } from '../ui/Button';
import { FormMessage } from '../ui/FormMessage';
import { Input } from '../ui/Input';

export function RegisterPage() {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, fields, message, run } = useSubmit();

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void run(() => register(name, email, password), { EMAIL_TAKEN: 'email' });
  }

  return (
    <AuthLayout title="Create an account" intro="One account for every event. You can book as soon as you are in.">
      <form noValidate onSubmit={onSubmit} className="flex max-w-sm flex-col gap-5">
        <Input label="Name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={fields.name} />
        <Input label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={fields.email} />
        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fields.password}
        />
        <FormMessage message={message} />
        <Button type="submit" busy={busy} className="w-full">
          Create account
        </Button>
        <p className="text-14 text-ink-2">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-ink underline decoration-2 underline-offset-4">
            Log in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
