# Doc-Drift Guard

**A live verification and freshness layer for Jira + Confluence, built on Atlassian Forge.**

Teams and AI assistants often trust outdated documentation as if it were current. Doc-Drift Guard checks, live, whether the Confluence page linked to a Jira ticket actually matches the latest engineering update **and how old that page is**. The answer is either *"Verified as of <date>"* or a clear warning: *"Stale: latest verified data unavailable."*

It runs as a panel directly inside the Jira ticket, so the check happens where the work happens.

---

## Why This Matters

AI tools have a well-known habit: when they can't find current information, they confidently return old information anyway.

- Ask for open job applications and you may get a form that stopped accepting responses long ago.
- Ask for current openings and you may get a listing that has been sitting on a site for two or three years.

The honest answer would be: *"This is the data I found, and it is as of <date>. I don't have anything newer that I can verify."*

The same failure happens inside engineering teams. A developer updates a Jira ticket with a breaking change, while the linked release notes in Confluence stay outdated. QA, support, API consumers and AI assistants then rely on documentation that is quietly wrong.

Doc-Drift Guard applies one principle to the place where we can build it fully on Atlassian tools:

> **Verify against the live source, show the date, and admit when the data is stale.**

Jira is treated as the source where the latest engineering updates are written. Confluence is the documentation that must be checked against it.

---

## Key Features

- **Jira Issue Panel (`jira:issuePanel`):** runs inside the ticket with a clear status view.
- **Live drift detection:** fetches the current Jira description and the linked Confluence page through Atlassian's REST APIs at the moment you open the panel. Nothing is cached or assumed.
- **Readiness Score (0%–100%):** based on how many release-critical terms mentioned in Jira are also present in Confluence.
- **Freshness verdict:** compares the last-updated timestamps of the Jira issue and the Confluence page, and shows a **"Verified as of"** time. A page older than 90 days is flagged as stale, and a stale page is never reported as "All In Sync", even if its keywords match.
- **Synonym-aware matching:** "database migration" counts as "db migration", and "rate limiting" counts as "rate limit". Confluence HTML is stripped before comparing, so formatting does not cause false misses.
- **One-click Jira comment:** posts the drift report (missing items, page age, verification time) onto the ticket so the team can act on it.
- **One-click re-verification:** after updating Confluence, **Re-verify Now** re-runs the check against fresh data.
- **Event trigger support:** includes an `avi:jira:updated:issue` trigger for issue updates.

---

## How It Works

1. **Fetch the Jira issue.** Calls `/rest/api/3/issue/{issueKey}` and extracts plain text from the description (Atlassian Document Format), plus the issue's `updated` timestamp.
2. **Find the linked Confluence page.** Calls `/rest/api/3/issue/{issueKey}/remotelink` and parses the `pageId` from the link metadata or URL.
3. **Read the Confluence page.** Calls `/wiki/api/v2/pages/{pageId}?body-format=storage` for the title, body and `version.createdAt`.
4. **Check release-critical terms.** For each tracked term that appears in the Jira description, checks whether the Confluence page contains it (or a synonym):

   | Term | Also matches |
   |---|---|
   | `refresh token` | `token refresh` |
   | `db migration` | `database migration`, `schema migration` |
   | `rate limit` | `rate limiting`, `throttling` |
   | `breaking change` | `breaking changes`, `backward incompatible` |

5. **Check freshness.**

   | Freshness | Rule |
   |---|---|
   | `fresh` | Page updated within 90 days and not older than the latest Jira update |
   | `behind` | Page is older than the latest Jira update |
   | `stale` | Page last updated more than 90 days ago |

6. **Render the verdict in Jira.**

   | Verdict | When |
   |---|---|
   | **All In Sync (Ready for Release)** | All tracked terms match and the page is not stale |
   | **Doc-Drift Detected** | A term in Jira is missing from Confluence |
   | **Stale Documentation** | Terms match, but the page is older than the threshold |
   | **No Confluence Page Linked** | The ticket has no linked Confluence page |

---

## Demo Screenshots

| Doc-Drift Detected | All In Sync | Stale Documentation |
|---|---|---|
| ![Drift Detected](assets/drift-detected.png) | ![All In Sync](assets/all-in-sync.png) | ![Stale Doc](assets/stale-doc.png) |

**Demo video:** (https://youtu.be/pDDVCwkyk1U)

---

## Usage / Demo Flow

1. Create a Jira ticket whose description mentions release terms (for example `refresh token`, `db migration`, `rate limit`, `breaking change`).
2. Link a Confluence page (for example *Release Notes - v1.0*) to the ticket.
3. Open the **Doc-Drift Guard** panel on the ticket.
4. See the **Readiness Score** (for example **67%**), the **Doc-Drift Detected** warning, and exactly which terms are missing.
5. Click **Post drift report to Jira** to leave the findings as a comment for the team.
6. Update and publish the Confluence page with the missing terms.
7. Click **Re-verify Now**. The score becomes **100%**, the verdict changes to **All In Sync**, and the panel shows the new "Verified as of" time.

---

## Architecture & Project Structure

```
doc-drift-guard/
├── manifest.yml            # Forge modules, permissions, runtime & app ID
├── src/
│   ├── index.js            # App entry point (exports handler & trigger run)
│   ├── resolvers/
│   │   └── index.js        # checkDrift + postComment resolvers (Jira & Confluence REST APIs)
│   └── frontend/
<<<<<<< HEAD
│       └── index.jsx       # React UI Kit frontend (Badge, SectionMessage, Re-verify button)
=======
│       └── index.jsx       # Forge UI Kit panel (score, freshness, verdict, actions)
├── assets/                 # Demo screenshots
>>>>>>> 13a1dbb (Update)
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
![Stale-Documentation](assets/stale.png)
Stale state shown by temporarily lowering the threshold to demonstrate the warning.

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
