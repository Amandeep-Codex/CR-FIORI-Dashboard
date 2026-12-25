# Change Requests

Open index.html in a recent desktop Chrome or Edge browser. For a stable browser storage origin, serve the folder with `python3 -m http.server 8080 --bind 127.0.0.1` and open http://127.0.0.1:8080.

Use the moon or sun button in the header to toggle dark mode. This browser remembers your choice. The calendar opens on the current local month or the start of an applied range. Latest CR month jumps to the most recent request without changing the selection.

OpenUI5 loads from sdk.openui5.org using the Horizon theme. The page includes local fallback controls for offline use. Keep the files together. The sample workbook is available from the help button.

- Choose a dashboard metric or chart category to open the corresponding list.
- Search across all ten fields. For Creation Date, select one day or two endpoints in the calendar and choose Apply. Both endpoints are included. Dots indicate request dates. For other filters, search or check multiple values, then choose Apply. Matches include any checked value within each field and must satisfy every active field. Clear selection and Apply removes a single filter. Choose No approver to find blank approvals. Reset clears all criteria. Choose Columns in the Request List to show or hide fields. At least one field must remain visible. The browser remembers your selection. Scroll horizontally for wider rows.
- Select an In process request to edit or delete it. Approved and Rejected requests open in read-only mode, including from the dashboard.
- Upload Excel reads the first worksheet of an unencrypted .xlsx file under 10 MB. Use the sample headings in any order. Only Approved By may be blank. Use Excel dates and times or YYYY-MM-DD and HH:MM:SS text. Format identifiers as text to preserve leading zeros.
- The import shows counts before applying changes. CR numbers match exactly. Matching In process rows are replaced in full, including blank approvers. Approved and Rejected rows are skipped and counted in the preview. Duplicate numbers within one upload cancel the import.
- Data stays in localStorage for the browser profile and origin. Clearing site data restores the sample. The app does not write back to the workbook or synchronize between users. Avoid editing in multiple tabs.

Select a row and click the **Copy CR** icon above the table. The draft uses the saved request values, suggests the next numeric CR number, sets the local creation date and time, starts In process and clears Approved By. Edit the fields before saving. Cancel discards the draft. The original stays unchanged.

On the dashboard or Request List, select a row using the circle on its left, then choose the overlapping squares above the table. Clicking the other cells opens the original.

In Request List, click any visible field heading to sort. Click again to reverse the order. The arrow indicates the current direction. Reset restores newest first.

Monthly Change Requests shows one vertical bar per CR type in each creation month, split by current status. The filters apply only to the chart. Select a segment to open matching rows. Months without any requests are omitted.
