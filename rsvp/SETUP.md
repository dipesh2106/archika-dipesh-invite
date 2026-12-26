# Google Sheets RSVP setup

The invitation keeps its existing WhatsApp RSVP until the Apps Script URL is
configured. The English and Hindi cards share the same form and spreadsheet.

1. Create a new Google Sheet in the Google account that should own the responses.
   Keep the sheet private.
2. From the sheet, open **Extensions > Apps Script**. Replace the contents of
   `Code.gs` with this folder's `Code.gs`. Add an HTML file named `Form` and
   copy this folder's `Form.html` into it. Save the project.
3. In **Project Settings > Script Properties**, add `RSVP_SPREADSHEET_ID`. Its
   value is the spreadsheet ID between `/d/` and `/edit` in the sheet's URL.
4. Choose **Deploy > New deployment > Web app**. Set **Execute as** to yourself
   and **Who has access** to **Anyone** so guests need not sign in. Deploy and
   authorize the requested spreadsheet access.
5. Send the deployed web app URL ending in `/exec` to the invitation maintainer,
   or set `rsvpFormUrl` in `invite.js` to that URL. Do not use the `/dev` URL.
   The invitation can then be published with the updated script.
6. Submit a test RSVP from each language. Confirm that both appear in the `RSVP`
   tab, then remove the test rows. A submission ID prevents a retry of the same
   form from creating a second row.

The sheet stores the guest's name, phone number, guest count, message, language,
submission ID and receipt date and 12-hour time in IST. Older timestamps ending in `Z`
remain in UTC; they are not converted. The header is made bold when a response
is saved. New responses record the language as `Hindi` or `English`; older
language codes are not changed. Anyone with the deployed URL can submit
responses, including spam; the form does not provide access to read the sheet.
Do not share the sheet itself publicly. After changing the Apps Script files,
use **Deploy > Manage deployments**, edit the existing web app deployment,
select **New version**, and deploy it. The changes apply to new responses.
The invitation adjusts the embedded form's height when this folder's current
`Form.html` is deployed; until then it uses a fixed-height fallback.
