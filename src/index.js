import api, { route } from '@forge/api';
export { handler } from './resolvers';

function extractTextFromADF(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.text) return node.text;
  if (Array.isArray(node.content)) {
    return node.content.map(extractTextFromADF).join(' ');
  }
  return '';
}

function extractPageId(link) {
  const globalId = link?.globalId || '';
  const matchGlobal = globalId.match(/pageId=(\d+)/);
  if (matchGlobal) return matchGlobal[1];

  const url = link?.object?.url || '';
  const matchUrl = url.match(/\/pages\/(\d+)/);
  if (matchUrl) return matchUrl[1];

  return null;
}

// Trigger function (manifest.yml calls it on issue updated events)
export async function run(event, context) {
  const issueId = event.issue?.id;
  const issueKey = event.issue?.key;
  console.log('Jira issue updated:', issueKey);

  if (!issueId) return;

  try {
    // 1. fetch Jira ticket details
    const issueRes = await api.asApp().requestJira(
      route`/rest/api/3/issue/${issueId}`
    );
    const issueData = await issueRes.json();
    const issueText = extractTextFromADF(issueData?.fields?.description).toLowerCase();

    // 2. Linked Confluence page search
    const linksRes = await api.asApp().requestJira(
      route`/rest/api/3/issue/${issueId}/remotelink`
    );
    const linksData = await linksRes.json();

    const confluenceLink = Array.isArray(linksData)
      ? linksData.find((l) => extractPageId(l))
      : null;

    if (!confluenceLink) {
      console.log(`No Confluence page linked to ${issueKey}`);
      return;
    }

    const pageId = extractPageId(confluenceLink);
    console.log('Found Confluence Page ID:', pageId);

    // 3. Confluence page content read
    const pageRes = await api.asApp().requestConfluence(
      route`/wiki/api/v2/pages/${pageId}?body-format=storage`
    );
    const pageData = await pageRes.json();
    const pageTitle = pageData?.title || 'Untitled';
    const pageContent = (pageData?.body?.storage?.value || '').toLowerCase();

    // 4. Basic Doc-Drift Check
    const keywordsToCheck = ['refresh token', 'db migration', 'rate limit', 'breaking change'];
    const driftReasons = [];

    for (const kw of keywordsToCheck) {
      if (issueText.includes(kw) && !pageContent.includes(kw)) {
        driftReasons.push(`Jira mentions "${kw}", but Confluence page "${pageTitle}" does not.`);
      }
    }

  // 5. Result logged
    console.log(`--- Drift Check for ${issueKey} ---`);
    if (driftReasons.length > 0) {
      console.log('DRIFT DETECTED:', driftReasons);
    } else {
      console.log('STATUS: In Sync / Verified.');
    }
  } catch (error) {
    console.error('Error during drift check:', error);
  }
}