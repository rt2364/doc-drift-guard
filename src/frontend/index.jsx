import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Text,
  Strong,
  SectionMessage,
  Stack,
  Button,
  Badge,
  Spinner,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const App = () => {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);

  const runCheck = async () => {
    setLoading(true);
    try {
      const data = await invoke('checkDrift');
      setResult(data);
    } catch (err) {
      setResult({ status: 'error', message: 'UI error: ' + err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runCheck();
  }, []);

  if (loading) {
    return (
      <Stack space="space.100">
        <Spinner size="small" />
        <Text>Checking for documentation drift...</Text>
      </Stack>
    );
  }

  if (!result || result.status === 'error') {
    return (
      <SectionMessage appearance="error" title="Error">
        <Text>{result?.message || 'Something went wrong.'}</Text>
      </SectionMessage>
    );
  }

  if (result.status === 'no-link') {
    return (
      <Stack space="space.100">
        <SectionMessage appearance="information" title="No Confluence Page Linked">
          <Text>{result.message}</Text>
        </SectionMessage>
        <Button onClick={runCheck}>Re-verify</Button>
      </Stack>
    );
  }

  const isDrift = result.status === 'drift';

  return (
    <Stack space="space.150">
      <Stack space="space.050">
        <Text>
          <Strong>Readiness Score:</Strong>{' '}
          <Badge appearance={isDrift ? 'removed' : 'added'} max={false}>
            {result.score}%
          </Badge>
        </Text>
        <Text>
          <Strong>Linked Page:</Strong> {result.pageTitle}
        </Text>
      </Stack>

      <SectionMessage
        appearance={isDrift ? 'warning' : 'success'}
        title={isDrift ? 'Doc-Drift Detected' : 'All In Sync (Ready for Release)'}
      >
        <Stack space="space.050">
          {result.driftReasons?.map((reason, idx) => (
            <Text key={`drift-${idx}`}>• {reason}</Text>
          ))}
          {result.passedChecks?.map((check, idx) => (
            <Text key={`pass-${idx}`}>• {check}</Text>
          ))}
          {result.driftReasons?.length === 0 && result.passedChecks?.length === 0 && (
            <Text>No matching keywords found to check.</Text>
          )}
        </Stack>
      </SectionMessage>

      <Button appearance="primary" onClick={runCheck}>
        Re-verify Now
      </Button>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);