/** A form-level error (not tied to one field), announced as soon as it appears. */
export function FormMessage({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="border-l-4 border-signal bg-card px-4 py-3 text-14 font-medium text-ink">
      {message}
    </p>
  );
}
