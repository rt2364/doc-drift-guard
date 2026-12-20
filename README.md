# Doc-Drift Guard

**Doc-Drift Guard** is an Atlassian Forge app for Jira and Confluence that detects documentation drift between a Jira issue description and its linked Confluence page before release.

Instead of manually checking whether release notes or documentation match engineering updates, Doc-Drift Guard surfaces a **Readiness Score**, highlights missing or synced key terms directly inside the Jira Issue Panel, and lets teams re-verify changes in one click.

---

## Problem It Solves

During fast release cycles, developers often update Jira tickets (adding breaking changes, migrations, or security updates) while linked Confluence release notes stay outdated. This creates confusion for QA, support, and API consumers.

Doc-Drift Guard catches this gap directly inside Jira so releases don't ship with outdated documentation.

---

## Key Features

- **Jira Issue Panel (`jira:issuePanel`)**: Embedded directly inside Jira tickets with a clear status view.
- **Automated Drift Detection**: Reads the Jira issue description (Atlassian Document Format) and compares it against the linked Confluence page content.
- **Readiness Score**: Calculates a live percentage score (`0%–100%`) based on how many critical release terms are synced across both Jira and Confluence.
- **Actionable Feedback**: Lists exactly which keywords are missing from Confluence and which ones are already in sync.
- **One-Click Re-verification**: Clicking **Re-verify Now** re-runs the check immediately after updating the Confluence page.
- **Event Trigger Support**: Includes a `jira:updated:issue` trigger (`avi:jira:updated:issue`) to listen for issue updates.

---

## How It Works

1. **Fetch Jira Issue**: Calls `/rest/api/3/issue/{issueKey}` and extracts plain text from the issue description's ADF structure.
2. **Find Linked Confluence Page**: Calls `/rest/api/3/issue/{issueKey}/remotelink` and parses the Confluence `pageId` from the link metadata/URL.
3. **Read Confluence Content**: Calls `/wiki/api/v2/pages/{pageId}?body-format=storage` to retrieve the page title and body.
4. **Check Keywords & Score**: Evaluates the following release-critical keywords (case-insensitive) whenever they appear in the Jira description:
   - `refresh token`
   - `db migration`
   - `rate limit`
   - `breaking change`
5. **Render Status in Jira UI**:
   - **Warning (`Doc-Drift Detected`)** if any keyword present in Jira is missing from Confluence.
   - **Success (`All In Sync (Ready for Release)`)** when all matched keywords are present in both places (or `100%` when none of the tracked keywords appear in the Jira description).
   - **Info (`No Confluence Page Linked`)** if the ticket does not yet have a linked Confluence page.

---

## Architecture & Project Structure

```text
doc-drift-guard/
├── manifest.yml            # Forge modules, permissions, runtime & app ID
├── src/
│   ├── index.js            # App entry point (exports handler & trigger run)
│   ├── resolvers/
│   │   └── index.js        # Backend checkDrift resolver (Jira & Confluence REST APIs)
│   └── frontend/
│       └── index.jsx       # React UI Kit frontend (Badge, SectionMessage, Re-verify button)
└── package.json
```

## Demo Screenshots
![Drift Detected](assets/drift-detected.png)
![All In Sync](assets/all-in-sync.png)
