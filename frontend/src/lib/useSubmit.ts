import { useState } from 'react';
import { ApiError } from '../api/client';

/**
 * Runs a form's request and keeps what the form needs to show: whether it
 * is in flight, the API's field errors (shown on the fields), and any other
 * error message (shown once, above the button).
 */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  async function run(request: () => Promise<unknown>, fieldForCode: Record<string, string> = {}) {
    setBusy(true);
    setFields({});
    setMessage(null);
    try {
      await request();
      return true;
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      const field = fieldForCode[error.code];
      if (field) setFields({ [field]: error.message });
      else if (Object.keys(error.fields).length > 0) setFields(error.fields);
      else setMessage(error.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { busy, fields, message, run };
}
