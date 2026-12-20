import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';

const resolver = new Resolver();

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

resolver.define('checkDrift', async (req) => {
  const issueKey = req.context?.extension?.issue?.key;
  if (!issueKey) {
    return { status: 'error', message: 'Issue key not found.' };
  }

  try {
    // 1. Fetch Jira issue description
    const issueRes = await api.asApp().requestJira(
      route`/rest/api/3/issue/${issueKey}`
    );
    const issueData = await issueRes.json();
    const issueText = extractTextFromADF(issueData?.fields?.description).toLowerCase();

    // 2. Find linked Confluence page
    const linksRes = await api.asApp().requestJira(
      route`/rest/api/3/issue/${issueKey}/remotelink`
    );
    const linksData = await linksRes.json();

    const confluenceLink = Array.isArray(linksData)
      ? linksData.find((l) => extractPageId(l))
      : null;

    if (!confluenceLink) {
      return {
        status: 'no-link',
        message: 'No Confluence page is linked to this ticket.',
        driftReasons: [],
        passedChecks: [],
      };
    }

    const pageId = extractPageId(confluenceLink);

    // 3. Read Confluence page content
    const pageRes = await api.asApp().requestConfluence(
      route`/wiki/api/v2/pages/${pageId}?body-format=storage`
    );
    const pageData = await pageRes.json();
    const pageTitle = pageData?.title || 'Untitled';
    const pageContent = (pageData?.body?.storage?.value || '').toLowerCase();

    // 4. Keyword-based drift check
    const keywordsToCheck = ['refresh token', 'db migration', 'rate limit', 'breaking change'];
    const driftReasons = [];
    const passedChecks = [];

    for (const kw of keywordsToCheck) {
      if (issueText.includes(kw)) {
        if (!pageContent.includes(kw)) {
          driftReasons.push(`Jira mentions "${kw}", but Confluence page "${pageTitle}" is missing it.`);
        } else {
          passedChecks.push(`"${kw}" is synced across both Jira and Confluence.`);
        }
      }
    }

    const total = driftReasons.length + passedChecks.length;
    const score = total === 0 ? 100 : Math.round((passedChecks.length / total) * 100);

    return {
      status: driftReasons.length > 0 ? 'drift' : 'synced',
      pageTitle,
      score,
      driftReasons,
      passedChecks,
    };
  } catch (error) {
    console.error('Resolver drift check error:', error);
    return { status: 'error', message: 'Check failed: ' + error.message };
  }
});

export const handler = resolver.getDefinitions();