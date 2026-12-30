# LedgerArc · Profile and trade journal

[Open the profile demo](https://gaurav-android-developer-1.github.io/ledgerarc-trade-admin/) · [Open the journal](https://gaurav-android-developer-1.github.io/ledgerarc-trade-admin/admin.html)

The homepage is an independent UI demo with sample results. Verification graphics are illustrative. Select **Trade admin** to open the separate journal. Select **LedgerArc** there to return home. Journal entries never populate the demo.

Record closed equity, futures and options trades, then review daily P&L, calendar totals and performance charts. Entries are manual and unverified. This app cannot place orders or verify broker records.

**Privacy** — The site and source are public. There is no login, server database or sync. Records stay in browser local storage. Other pages on the same origin and people using the same browser profile may access them. Keep credentials, personal data, trade backups and account numbers out of GitHub.

## Profiles

Use **New profile** for a separate journal, or **Edit profile** to rename the existing one. The profile picker changes which trades and reports you see. Names and handles appear in shared links. Profiles are local workspaces, not separate logins. Export a backup for each one. Import restores the trades and posts into the currently selected profile. Only share profiles you have permission to manage.

## Daily P&L

1. In the journal choose **Add trade → Save & review day**. Review the total and press **Publish day**. A day with missing fees uses gross P&L for every position.
2. For a direct amount, choose **Publish day → Manual P&L** and enter a signed rupee amount. Choose **#NoTradeDay** to explicitly report no trades. Choose **P&L not shared** to post a gap without amounts, including at either end of the timeline. Use **Market holiday** to skip a weekday. Holiday dates are visible to recipients in the link data.
3. **Daily P&L** orders dates newest first. Gaps count Monday through Friday between the earliest entry and today (IST), or the chosen filter boundaries. The app does not fetch exchange calendars. Published days are snapshots. Republish after changing trades.
4. **Share day** creates a link for one date. **Share timeline** includes the published reports in the date range, including all published reports when no filters are set. The recipient sees a read-only snapshot, separate from the profile demo. Send links only to intended recipients. Anyone with the link can read, forward or alter its contents. Old copies cannot be revoked. No server authentication or broker verification is involved.

Published days use local storage key `ledgerarc.daily.v1` and are included in journal backups. A restore replaces both lists. Use `snapshot`, `sequence`, `dailyRender` and `shareDays` in journal.js to maintain this feature. Test a Monday and Wednesday with an unshared Tuesday, a holiday, negative P&L, a no-trade day, and a shared link in a fresh browser.

## Editing guide

| To change | Open | Look for |
| --- | --- | --- |
| Homepage, tabs and menus | [index.html](index.html) | Inline styles and module. Search for `header`, `profile` and `mount` |
| Sample reports | [index.html](index.html) | `demo`, `contracts` and `noTradeTimes`. Keep example labels visible. |
| Journal layout, buttons and input fields | [admin.html](admin.html) | The form with ID `trade` and its input names |
| Colours, spacing and mobile layout | [styles.css](styles.css) | `--blue`, `.metrics`, `.fields` and the 680px media query. The first lines contain embedded fonts. |
| Trade types, required values or duplicates | [journal.js](journal.js) | `parseTrade` and `validate` |
| P&L and totals | [journal.js](journal.js) | `paise`, `gross`, `summary` and `report` |
| Charts and tables | [journal.js](journal.js) | `plot`, `monthly`, `calendar` and `render` |
| Editing, saving or restoring | [journal.js](journal.js) | `show`, `preview`, `save`, `form.onsubmit` and the upload handler |

For a new field, add a named input, validate it in `parseTrade`, display it in `render` and check old backups still load. Escape user text with `esc` before inserting HTML. Keep the storage key `ledgerarc.admin.manual.v1` stable unless you also migrate existing records.

## Run locally

Clone the repository and run `python3 -m http.server 8000 --bind 127.0.0.1` from its root. Open [localhost](http://127.0.0.1:8000/) in a modern browser. No package installation or build is required. Use HTTP for JavaScript modules.

## Test before publishing

1. Check the profile tabs and daily reports, then open **Trade admin**. Add a fictional Buy trade with 10 units, ₹100 entry, ₹105 exit and ₹2 charges. Expect ₹50 gross and ₹48 net. A Sell with the same values gives −₹50 gross and −₹52 net.
2. Leave charges blank. Net stays unknown and reports use gross for that range. Enter zero only when charges are known to be zero.
3. Test editing, duplicate detection, calendar selection and the mobile layout. Date filters affect totals. Symbol search and side filters affect only the trades table.
4. Reload to check persistence. Test backup import with disposable data because import replaces the current journal after confirmation.

Money uses integer paise and BigInt. Quantity means units. Only chart coordinates use floating point for monetary values.

## Deployment

GitHub Pages serves the repository root on `main`. Review changes on a branch, then merge into `main` and check the Pages deployment under Actions. Keep the HTML, CSS and JavaScript together. The embedded Roboto licence is in the HTML.

To move records from the offline file, use **Export backup** there and **Import backup** on the live page. Store the JSON privately. Never commit it.
