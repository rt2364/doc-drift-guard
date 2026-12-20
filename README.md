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

---

## Tech Stack

- **Platform**: Atlassian Forge (`nodejs26.x`, `arm64`, 256 MB memory)
- **Frontend**: Forge UI Kit (`@forge/react`, `@forge/bridge`, `render: native`)
- **Backend**: Forge Resolvers (`@forge/resolver`, `@forge/api`)
- **Modules**: `jira:issuePanel`, `macro`, `trigger` (`avi:jira:updated:issue`)
- **Permissions / Scopes**:
  - `read:jira-work`
  - `write:jira-work`
  - `read:page:confluence`

---

## Setup & Installation

### Prerequisites

- Node.js installed locally
- Atlassian Forge CLI installed (`npm install -g @forge/cli`)
- An Atlassian developer account with a Jira + Confluence cloud site

### Local Setup & Deployment

> **Note:** If you are deploying your own copy of this app, run `forge register` first to generate your own `app.id` in `manifest.yml`.

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Log in to Forge CLI**

   ```bash
   forge login
   ```

3. **Deploy the app**

   ```bash
   forge deploy
   ```

4. **Install on your Atlassian site**

   Install on both Jira and Confluence on the same site when prompted:

   ```bash
   forge install
   ```

   To upgrade an existing installation after manifest/scope changes:

   ```bash
   forge install --upgrade
   ```

5. **Run locally for development (optional)**

   ```bash
   forge tunnel
   ```

---

## Usage / Demo Flow

1. Create or open a Jira ticket containing release keywords in its description (e.g., `refresh token`, `db migration`, `rate limit`, `breaking change`).
2. Link a Confluence page (e.g., *Release Notes - v1.0*) to that Jira ticket.
3. Click the **Doc-Drift Guard** icon/panel on the Jira ticket.
4. Observe the **Readiness Score** and **Doc-Drift Detected** warning listing any missing keywords.
5. Update and publish the linked Confluence page with the missing terms.
6. Return to the Jira ticket and click **Re-verify Now** — the score updates to `100%` and switches to **All In Sync (Ready for Release)**.

## Demo Screenshots

![Drift Detected](assets/drift-detected.png)
![All In Sync](assets/all-in-sync.png)

---

## Known Limitations & Future Roadmap

- Currently performs keyword-based drift detection against a fixed list of four terms (`refresh token`, `db migration`, `rate limit`, `breaking change`).
- Planned improvements:
  - Semantic / AI-powered diffing between Jira descriptions and Confluence docs
  - Configurable custom keyword rules per project
  - Automated Jira comments or workflow checks when drift is detected
  - Support for checking multiple linked Confluence pages at once

---

## License

This project is licensed under the MIT License.
