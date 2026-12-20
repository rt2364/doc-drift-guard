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

const formatDate = (iso) => (iso ? new Date(iso).toLocaleString() : 'unknown');

const App = () => {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [commentMsg, setCommentMsg] = useState('');
  const [posting, setPosting] = useState(false);

  const runCheck = async () => {
    setLoading(true);
    setCommentMsg('');
    try {
      const data = await invoke('checkDrift');
      setResult(data);
    } catch (err) {
      setResult({ status: 'error', message: 'UI error: ' + err.message });
    } finally {
      setLoading(false);
    }
  };

  const postComment = async () => {
    setPosting(true);
    try {
      const res = await invoke('postComment', {
        score: result.score,
        driftReasons: result.driftReasons,
        freshness: result.freshness,
      });
      setCommentMsg(res?.message || 'Done.');
    } catch (err) {
      setCommentMsg('Could not post comment: ' + err.message);
    } finally {
      setPosting(false);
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

  const isSynced = result.status === 'synced';
  const f = result.freshness || {};

  const title = {
    synced: 'All In Sync (Ready for Release)',
    drift: 'Doc-Drift Detected',
    stale: 'Stale Documentation: latest verified data unavailable',
  }[result.status];

  const freshnessText = {
    fresh: `Confluence page updated ${f.ageDays} day(s) ago.`,
    behind: `Confluence page (updated ${f.ageDays} day(s) ago) is older than the latest Jira update.`,
    stale: `Confluence page was last updated ${f.ageDays} day(s) ago. It may be outdated.`,
    unknown: 'Confluence last-updated time is unavailable.',
  }[f.status || 'unknown'];

  return (
    <Stack space="space.150">
      <Stack space="space.050">
        <Text>
          <Strong>Readiness Score:</Strong>{' '}
          <Badge appearance={isSynced ? 'added' : 'removed'} max={false}>
            {result.score}%
          </Badge>
        </Text>
        <Text>
          <Strong>Linked Page:</Strong> {result.pageTitle}
        </Text>
        <Text>
          <Strong>Freshness:</Strong> {freshnessText}
        </Text>
        <Text>
          <Strong>Jira last updated:</Strong> {formatDate(f.jiraUpdated)}
        </Text>
        <Text>
          <Strong>Confluence last updated:</Strong> {formatDate(f.docUpdated)}
        </Text>
        <Text>
          <Strong>Verified as of:</Strong> {formatDate(f.verifiedAt)}
        </Text>
      </Stack>

      <SectionMessage appearance={isSynced ? 'success' : 'warning'} title={title}>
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

      {!isSynced && (
        <Button onClick={postComment} isDisabled={posting}>
          {posting ? 'Posting...' : 'Post drift report to Jira'}
        </Button>
      )}
      {commentMsg ? <Text>{commentMsg}</Text> : null}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);