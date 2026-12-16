import { useState, type FormEvent } from 'react';

/** Client-side check mirrors Task.subject: required after trimming (FR-001). The server checks again. */
export function CreateTaskForm({ onCreate }: { onCreate: (subject: string) => void }) {
  const [subject, setSubject] = useState('');
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = subject.trim();
    if (!trimmed) {
      setError('A subject is required');
      return;
    }
    setError(null);
    setSubject('');
    onCreate(trimmed);
  }

  return (
    <form className="create" onSubmit={submit} noValidate>
      <label>
        New task
        <input
          value={subject}
          maxLength={200}
          onChange={(e) => setSubject(e.target.value)}
          aria-invalid={error !== null}
          aria-describedby={error ? 'create-error' : undefined}
        />
      </label>
      <button type="submit">Add</button>
      {error && (
        <p id="create-error" role="alert" className="error">
          {error}
        </p>
      )}
    </form>
  );
}
