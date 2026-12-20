import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';

const resolver = new Resolver();

// Confluence page इतने दिन से पुराना हो तो "stale"
const STALE_DAYS = 90;

// कीवर्ड -> उसके synonyms
const RULES = {
  'refresh token': ['refresh token', 'token refresh'],
  'db migration': ['db migration', 'database migration', 'schema migration'],
  'rate limit': ['rate limit', 'rate limiting', 'throttling'],
  'breaking change': ['breaking change', 'breaking changes', 'backward incompatible'],
};

function extractTextFromADF(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.text) return node.text;
  if (Array.isArray(node.content)) {
    return node.content.map(extractTextFromADF).join(' ');
  }
  return '';
}

// lowercase, HTML tags हटाओ, - और _ को space बनाओ, extra spaces हटाओ
function normalize(text) {
  return (text || '')
    .toLowerCase()
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function containsAny(text, variants) {
  return variants.some((v) => text.includes(v));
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
    // 1. Jira issue (description + last updated)
    const issueRes = await api.asApp().requestJira(
      route`/rest/api/3/issue/${issueKey}?fields=summary,description,updated`
    );
    const issueData = await issueRes.json();
    const issueText = normalize(extractTextFromADF(issueData?.fields?.description));
    const jiraUpdated = issueData?.fields?.updated || null;

    // 2. Linked Confluence page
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

    // 3. Confluence page content + version info
    const pageRes = await api.asApp().requestConfluence(
      route`/wiki/api/v2/pages/${pageId}?body-format=storage`
    );
    const pageData = await pageRes.json();
    const pageTitle = pageData?.title || 'Untitled';
    const pageContent = normalize(pageData?.body?.storage?.value);
    const docUpdated = pageData?.version?.createdAt || null;

    // 4. Keyword drift check
    const driftReasons = [];
    const passedChecks = [];

    for (const [kw, variants] of Object.entries(RULES)) {
      if (containsAny(issueText, variants)) {
        if (!containsAny(pageContent, variants)) {
          driftReasons.push(`Jira mentions "${kw}", but Confluence page "${pageTitle}" is missing it.`);
        } else {
          passedChecks.push(`"${kw}" is synced across both Jira and Confluence.`);
        }
      }
    }

    const total = driftReasons.length + passedChecks.length;
    const score = total === 0 ? 100 : Math.round((passedChecks.length / total) * 100);

    // 5. Freshness check
    let freshness = { status: 'unknown', ageDays: null, jiraUpdated, docUpdated };
    if (docUpdated) {
      const ageDays = Math.floor((Date.now() - new Date(docUpdated).getTime()) / 86400000);
      const docBehindJira =
        jiraUpdated && new Date(docUpdated).getTime() < new Date(jiraUpdated).getTime();

      let fStatus = 'fresh';
      if (ageDays > STALE_DAYS) fStatus = 'stale';
      else if (docBehindJira) fStatus = 'behind';

      freshness = { status: fStatus, ageDays, jiraUpdated, docUpdated };
    }
    freshness.verifiedAt = new Date().toISOString();

    // 6. Final verdict: keywords OK होने पर भी stale doc "synced" नहीं मानी जाएगी
    let status = 'synced';
    if (driftReasons.length > 0) status = 'drift';
    else if (freshness.status === 'stale') status = 'stale';

    return { status, pageTitle, score, driftReasons, passedChecks, freshness };
  } catch (error) {
    console.error('Resolver drift check error:', error);
    return { status: 'error', message: 'Check failed: ' + error.message };
  }
});

// One-click: drift report को Jira comment के रूप में post करो
resolver.define('postComment', async (req) => {
  const issueKey = req.context?.extension?.issue?.key;
  if (!issueKey) return { ok: false, message: 'Issue key not found.' };

  const { score, driftReasons = [], freshness } = req.payload || {};

  const lines = [`Doc-Drift Guard report: Readiness Score ${score}%`];
  if (driftReasons.length) {
    lines.push('Missing in Confluence:');
    driftReasons.forEach((r) => lines.push(`- ${r}`));
  }
  if (freshness?.ageDays !== null && freshness?.ageDays !== undefined) {
    lines.push(`Confluence page last updated ${freshness.ageDays} day(s) ago (status: ${freshness.status}).`);
  }
  lines.push(`Verified as of ${freshness?.verifiedAt || new Date().toISOString()}.`);

  const body = {
    type: 'doc',
    version: 1,
    content: lines.map((t) => ({ type: 'paragraph', content: [{ type: 'text', text: t }] })),
  };

  try {
    const res = await api.asApp().requestJira(
      route`/rest/api/3/issue/${issueKey}/comment`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body }),
      }
    );
    return { ok: res.ok, message: res.ok ? 'Comment posted.' : `Failed (${res.status}).` };
  } catch (error) {
    return { ok: false, message: error.message };
  }
});

export const handler = resolver.getDefinitions();