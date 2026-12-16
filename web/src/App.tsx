import { useEffect, useState } from 'react';
import { api } from './api/client';
import { SignIn } from './pages/SignIn';
import { TasksPage } from './pages/TasksPage';

export function App() {
  // null = checking, false = signed out, true = signed in (probed with GET /tasks).
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    api
      .getTasks()
      .then(() => setSignedIn(true))
      .catch(() => setSignedIn(false));
  }, []);

  if (signedIn === null) return <p role="status">Loading…</p>;
  if (!signedIn) return <SignIn onSignedIn={() => setSignedIn(true)} />;
  return <TasksPage onSignedOut={() => setSignedIn(false)} />;
}
