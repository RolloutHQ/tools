import { Alert, Card, Container, Stack, Text, Title } from '@mantine/core';
import { useEffect, useRef, useState } from 'react';
import { getNonce, signInWithGoogle, type Session } from '../api';

const GSI_SRC = 'https://accounts.google.com/gsi/client';

function loadGoogleIdentityServices(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GSI_SRC}"]`);
    const script = existing ?? document.createElement('script');
    script.addEventListener('load', () => resolve(), { once: true });
    script.addEventListener('error', () => reject(new Error('GIS failed to load')), { once: true });
    if (!existing) {
      script.src = GSI_SRC;
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

type SignInProps = {
  googleClientId: string;
  onSignedIn: (session: Session) => void;
};

export function SignIn({ googleClientId, onSignedIn }: SignInProps) {
  const buttonRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // The nonce ties the ID token Google returns to this browser.
        const [{ nonce }] = await Promise.all([getNonce(), loadGoogleIdentityServices()]);
        if (cancelled || !buttonRef.current || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          nonce,
          auto_select: false,
          callback: async ({ credential }) => {
            try {
              onSignedIn(await signInWithGoogle(credential));
            } catch {
              setError('Sign-in failed. Reload the page and try again.');
            }
          },
        });
        window.google.accounts.id.renderButton(buttonRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'signin_with',
          shape: 'rectangular',
        });
      } catch {
        if (!cancelled) setError('Google sign-in could not load. Reload the page to try again.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [googleClientId, onSignedIn]);

  return (
    <Container size="sm" mt="4rem">
      <Card withBorder padding="xl" radius="md">
        <Stack gap="md">
          <Title order={2}>Build an automation with Rollout</Title>
          <Text>
            This demo shows Rollout's embedded integrations in action. Connect your apps, such as
            Gmail, and set up an automation that runs when something happens in one of them.
          </Text>
          <Text c="dimmed" size="sm">
            Sign in with your Google account to start. Your automations are saved to your account.
          </Text>
          <div ref={buttonRef} />
          {error && <Alert color="red">{error}</Alert>}
        </Stack>
      </Card>
    </Container>
  );
}
