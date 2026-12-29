import { Center, Loader, Text } from '@mantine/core';
import {
  AutomationCreator,
  AutomationsManager,
  RolloutConnectProvider,
} from '@rollout/connect-react';
import { useCallback, useEffect, useState } from 'react';
import { getRolloutToken, NotSignedInError } from '../api';

type WorkflowBuilderProps = {
  apiBaseUrl: string;
  onSessionEnded: () => void;
};

export function WorkflowBuilder({ apiBaseUrl, onSessionEnded }: WorkflowBuilderProps) {
  const [hasAutomations, setHasAutomations] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);

  const fetchToken = useCallback(async () => {
    try {
      return await getRolloutToken();
    } catch (err) {
      if (err instanceof NotSignedInError) onSessionEnded();
      throw err;
    }
  }, [onSessionEnded]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch(`${apiBaseUrl}/automations`, {
        headers: { Authorization: `Bearer ${await fetchToken()}`, Accept: 'application/json' },
      });
      if (!res.ok) throw new Error(`Automations request failed: ${res.status}`);
      const automations = (await res.json()) as unknown[];
      if (!cancelled) setHasAutomations(automations.length > 0);
    })().catch((err) => {
      if (!cancelled && !(err instanceof NotSignedInError)) setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [apiBaseUrl, fetchToken]);

  if (failed)
    return <Text c="red">Your automations could not load. Reload the page to try again.</Text>;
  if (hasAutomations === null) {
    return (
      <Center>
        <Loader />
      </Center>
    );
  }

  return (
    <RolloutConnectProvider token={fetchToken} apiBaseUrl={apiBaseUrl}>
      {hasAutomations ? (
        <AutomationsManager />
      ) : (
        <AutomationCreator
          prefilled={{ name: 'My First Automation' }}
          onAutomationCreated={() => setHasAutomations(true)}
        />
      )}
    </RolloutConnectProvider>
  );
}
