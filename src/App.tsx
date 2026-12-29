import { Center, Container, Loader, Text, Title } from '@mantine/core';
import { useCallback, useEffect, useState } from 'react';
import { getSession, NotSignedInError, signOut, signOutEverywhere, type Session } from './api';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { SignIn } from './components/SignIn';
import { WorkflowBuilder } from './components/WorkflowBuilder';

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    getSession().then(setSession, () => setError(true));
  }, []);

  // A request refused as signed out (the session ended) shows the sign-in page.
  const onSessionEnded = useCallback(() => {
    setSession((s) => (s ? { ...s, signedIn: false, name: undefined } : s));
  }, []);

  const handleSignOut = async (everywhere: boolean) => {
    // Leave nothing of this app in the browser: Google stops picking the
    // account by itself, and the color scheme Mantine saved is removed.
    window.google?.accounts.id.disableAutoSelect();
    window.localStorage.removeItem('mantine-color-scheme-value');
    try {
      setSession(await (everywhere ? signOutEverywhere() : signOut()));
    } catch (err) {
      if (err instanceof NotSignedInError) onSessionEnded();
      else setError(true);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header
        name={session?.signedIn ? session.name : undefined}
        onSignOut={() => handleSignOut(false)}
        onSignOutEverywhere={() => handleSignOut(true)}
      />
      <div style={{ flexGrow: 1 }}>
        {error ? (
          <Center mt="3rem">
            <Text c="red">Something went wrong. Reload the page to try again.</Text>
          </Center>
        ) : !session ? (
          <Center mt="3rem">
            <Loader />
          </Center>
        ) : session.signedIn ? (
          <Container mt="3rem">
            <Title my="2rem">👋 Hi {session.name}</Title>
            <WorkflowBuilder
              apiBaseUrl={session.rolloutApiBaseUrl}
              onSessionEnded={onSessionEnded}
            />
          </Container>
        ) : (
          <SignIn googleClientId={session.googleClientId} onSignedIn={setSession} />
        )}
      </div>
      <Footer />
    </div>
  );
}
