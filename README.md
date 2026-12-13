# SpendWise

**Track spending. Spot patterns. Plan ahead.**

SpendWise is an expense tracker for recording purchases, reviewing spending trends, setting category budgets, and tracking savings goals. Accounts use Supabase Authentication and Postgres so each user can access their data across devices. The browser interface can be served directly by Node.js or by the optional Flask frontend, which forwards API requests to Node.js.

## Contents

- [Features](#features)
- [Requirements](#requirements)
- [Run the application](#run-the-application)
- [Deploy to Vercel](#deploy-to-vercel)
- [Run the tests](#run-the-tests)
- [How it works](#how-it-works)
- [Currency and amounts](#currency-and-amounts)
- [API reference](#api-reference)
- [Project structure](#project-structure)
- [Data, privacy, and limitations](#data-privacy-and-limitations)
- [License](#license)

## Features

### Expense tracking

- Add, edit, and delete expenses with an amount, category, date, and optional description.
- Add notes to every transaction, including small purchases, and download a formatted SpendWise expense slip for each entry. Open the downloaded HTML slip and use Print / Save as PDF for a PDF copy.
- Manually label each expense as Valuable or Poor and compare group totals in separate all-time and current-month overview pie charts; older unlabeled records remain unclassified until reviewed.
- Switch between light and dark themes; your choice is saved in this browser.
- Search by description, category, or date; filter by category and month.
- Review dated expenses and totals for the current month and all recorded spending.

### People and debts

- Record who owes you and who you owe, with names, amounts, dates, and optional reasons.
- Add partial payments to keep remaining balances accurate; payment history is retained, and fully settled records stay visible.

### Insights and budgets

- Compare the current month with the previous month, including category-level changes and percentages.
- Show in-app alerts when total or category spending increases month over month.
- Flag unusually large expenses when an amount is at least twice the category median, provided there are at least three expenses in the comparison period; show the transaction, median, sample size, and reason.
- Set category budgets by month, track utilization, and see alerts at 75%, 90%, and 100%.
- See the remaining monthly balance across all category budgets.
- Forecast expected month-end and category spending using recent monthly history; compare the forecast with budgets to estimate remaining budget headroom.
- Ask the local rule-based assistant spending questions, or opt in per question to Gemini for broader financial insights based on aggregated spending summaries.
- View a monthly calendar with daily totals and high-spending days; identify possible weekly or monthly recurring expenses from transaction history.

### Savings and currency

- Create savings goals with a target and deadline, update the saved amount, and track progress and the monthly saving pace.
- Use INR, USD, EUR, GBP, or NPR for display and expense entry. Values are stored in INR.
- Sign in with email and password to sync expenses, budgets, savings goals, debts, and recurring schedules across devices; guests can browse but must sign in to save.
- Keep exchange-rate cache files on the server.
- Open the overview, spending comparison, expense forecasting, financial assistant, budgets, savings goals, and expense calendar as separate pages.
- Schedule weekly or monthly recurring expenses, pause or resume schedules, edit dates and amounts, and generate due entries in the ledger.

## Requirements

- Node.js 18 or newer
- npm, included with Node.js
- A Supabase project with Auth and Postgres enabled
- Python 3 and pip for the optional Flask frontend
- Internet access to retrieve fresh currency exchange rates (optional if a rate cache already exists)
- A Gemini API key to use optional hosted AI assistance (optional)

SpendWise uses Node.js built-in modules plus `dotenv` to load local environment variables from `.env`.

## Run the application

### Configure Supabase

1. Create a Supabase project.
2. In the Supabase SQL Editor, run [`supabase/migrations/20261213000000_spendwise_user_collections.sql`](./supabase/migrations/20261213000000_spendwise_user_collections.sql) to create the per-user collection table and row-level security policies.
3. In **Authentication → URL Configuration**, set the Site URL to the browser-visible app origin. Add the login page for that origin to the redirect URL allowlist (for example, `http://127.0.0.1:5000/login.html` when using Flask locally).
4. Enable email confirmation. In **Authentication → Email Templates → Confirm signup**, set the confirmation link to `<a href="{{ .SiteURL }}/api/auth/verify?token_hash={{ .TokenHash }}&amp;type=email">Confirm your email</a>`. The server verifies the one-time token, sets the session cookies, and signs the user in automatically. Set the Supabase Site URL to the app origin.
5. Copy `.env.example` to `.env`, then set the required variables from your Supabase project's API settings:

```bash
cp .env.example .env
```

Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `.env`. Use the browser-visible origin for `APP_ORIGIN`: port `5000` with Flask or `3000` with the Node-served frontend. Production must use an HTTPS origin. Legacy `SUPABASE_ANON_KEY` is also accepted. Requests use the publishable key plus the signed-in user's access token so database RLS remains active. **Do not add `SUPABASE_SECRET_KEY` or a service-role key**; this app does not need them. It also verifies access tokens through Supabase Auth, so no `SUPABASE_JWKS_URL` is needed.

### Deploy to Vercel

The Vercel adapter exposes the API as a serverless function in `api/index.js`. Static files are served from `public/`, and `vercel.json` routes the app's friendly page URLs and API paths. The original Node server remains available for local development and non-serverless hosts.

1. Import the repository into Vercel and use the **Other** framework preset. No build command is required.
2. Add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` as Vercel environment variables for the environments you will deploy.
3. Set `APP_ORIGIN` for the **Production** environment to the exact public origin, for example `https://spendwise.example.com` (no trailing slash). Leave it unset for Preview deployments so the handler can use Vercel's `VERCEL_URL` origin fallback.
4. In Supabase Authentication URL Configuration, set the Site URL to the production origin and allow the app's login URL as a redirect URL. The Confirm signup template uses `.SiteURL`, so preview signups will complete on the configured Site URL unless you configure a separate Supabase project or confirmation template for previews. Apply the database migration described above.
5. Deploy and test signup, email confirmation, sign-in, saving, and sign-out using the deployed origin.

Vercel's filesystem is not persistent, so only the exchange-rate cache uses `/tmp` there; user records are stored in Supabase. Set `GEMINI_API_KEY` in Vercel if you want to enable the optional Gemini assistant. Do not configure a Supabase service-role key.

### Flask frontend with Node.js backend

The Flask frontend serves the existing SpendWise page and forwards its `/api` requests to the Node.js backend. This keeps the current browser UI and Node API connected without duplicating the application template.

Install the Python dependency once:

```bash
python3 -m pip install -r requirements.txt
```

Start the backend in one terminal:

```bash
npm start
```

Start Flask in a second terminal:

```bash
python3 flask_frontend.py
```

Open [http://127.0.0.1:5000](http://127.0.0.1:5000) in a browser. Flask listens locally by default and proxies API requests to `http://127.0.0.1:3000`.

Set `SPENDWISE_NODE_API` to change the Node API URL. `FLASK_HOST` and `FLASK_PORT` configure Flask's bind address and port.

### Node.js-served frontend

To run without Flask, start the Node.js server and open [http://127.0.0.1:3000](http://127.0.0.1:3000):

```bash
npm start
```

If running this mode, set `APP_ORIGIN="http://127.0.0.1:3000"` instead. Open `/login.html` to sign in or create an account.

Feature pages are available at `/comparison`, `/forecasting`, `/assistant`, `/budgets`, `/savings-goals`, `/calendar`, and `/recurring-expenses` in either serving mode. The overview remains at `/`.

To use a different port:

```bash
PORT=4000 npm start
```

To enable optional Gemini responses, set the API key in the server environment before starting SpendWise:

```bash
export GEMINI_API_KEY="your-gemini-api-key"
npm start
```

The key stays on the server and is never sent to the browser. `GEMINI_MODEL` optionally selects a Gemini model; the default is `gemini-2.5-flash`. Gemini is opt-in per question in the assistant page. If the key is not configured, the local assistant remains available.

To make the server reachable from other devices, set `HOST` as well:

```bash
HOST=0.0.0.0 PORT=3000 npm start
```

For production, deploy behind HTTPS, set `APP_ORIGIN` to the public HTTPS origin, and keep the Supabase project URL and key in the server's environment. Auth cookies are HttpOnly and Secure in production. Review Supabase's email, password, backup, and database security settings before inviting users.

## Run the tests

```bash
npm test
python3 -m unittest discover -s test -p 'test_*.py'
```

The Node.js tests use temporary data files and mocked Supabase responses to cover authentication, account data isolation, serverless-parsed request bodies, API behavior, validation, currency conversion, exchange-rate caching, budgets, spending comparisons, savings goals, and expense-calendar calculations. The Python tests check that Flask renders the existing pages and proxies API requests and responses correctly.

## How it works

```text
Browser
  ├── Node.js-only mode: Node.js serves the UI and API
  ├── Flask mode: Flask serves the UI and forwards /api/* requests
  └── Vercel mode: Vercel serves the UI and invokes a serverless API function
                                  │
                                  ▼
                    Node.js API (server/ or api/)
                                  │
                                  ▼
                      Supabase Auth + Postgres
```

In Flask mode, the browser sends same-origin requests to Flask, which forwards cookies and API requests to Node.js. In Vercel mode, the serverless function calls the same API handler. The backend handles authentication, validation, currency conversion, and persistence in each mode. Postgres row-level security scopes each collection to its owner. Exchange rates come from [ExchangeRate-API](https://www.exchangerate-api.com/) and are cached locally (ephemerally under `/tmp` on Vercel).

## Currency and amounts

INR is the default and the application's **storage currency**. The currency selector changes the currency used to display totals and individual expenses. When adding or editing an expense, the amount is interpreted in the selected currency, converted to INR, and stored as integer paise (`amountCents`). The API returns expense amounts in INR.

Exchange rates are relative to INR. SpendWise refreshes the local cache when it is more than six hours old. If the provider is unavailable, the app uses the last successfully cached rates and indicates that they may be stale. If no cache is available, the app remains usable in INR-only mode until rates can be loaded.

Rates are indicative, not a quote for a financial transaction. Existing expenses are displayed using the currently available rate; historical exchange rates for each expense date are not stored. The selected display currency is saved in browser local storage.

## API reference

All endpoints are served from the same origin as the browser UI.
Account-data mutations require sign-in; guest reads return empty collections. Authentication and mutation requests are protected by an exact same-origin check.

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/auth/signup` | Create an email/password account |
| `POST` | `/api/auth/login` | Sign in and set HttpOnly session cookies |
| `POST` | `/api/auth/session` | Exchange the Supabase email-confirmation session for cookies |
| `GET` | `/api/auth/verify?token_hash=...&type=email` | Verify signup email and sign in automatically |
| `POST` | `/api/auth/logout` | Revoke the session and clear cookies |
| `GET` | `/api/auth/me` | Get the current signed-in account |
| `GET` | `/api/expenses` | List expenses; amounts are returned in INR |
| `GET` | `/api/spending-comparison?month=YYYY-MM` | Compare a month with the previous month |
| `GET` | `/api/expense-forecast` | Estimate current month-end and category spending from recent history and monthly budgets |
| `GET` | `/api/financial-assistant/status` | Report whether optional Gemini assistance is configured |
| `POST` | `/api/financial-assistant` | Answer locally or, when `useGemini` is true, use Gemini with summarized financial context |
| `GET` | `/api/expense-calendar?month=YYYY-MM` | Get daily totals, high-spending days, and recurring patterns |
| `POST` | `/api/expenses` | Create an expense, optionally including a note (up to 500 characters) |
| `PUT` | `/api/expenses/:id` | Update an expense |
| `DELETE` | `/api/expenses/:id` | Delete an expense |
| `GET` | `/api/budgets?month=YYYY-MM` | List budgets for a month |
| `PUT` | `/api/budgets` | Create or replace a category budget |
| `DELETE` | `/api/budgets?month=YYYY-MM&category=Food` | Delete a category budget |
| `GET` | `/api/savings-goals` | List savings goals; amounts are returned in INR |
| `POST` | `/api/savings-goals` | Create a savings goal; returns a calculated savings plan |
| `PUT` | `/api/savings-goals/:id` | Update a savings goal, including its saved amount |
| `DELETE` | `/api/savings-goals/:id` | Delete a savings goal |
| `GET` | `/api/exchange-rates` | Get current or cached rates relative to INR |
| `GET` | `/api/recurring-expenses` | List recurring expense schedules |
| `POST` | `/api/recurring-expenses` | Create a weekly or monthly recurring expense |
| `PUT` | `/api/recurring-expenses/:id` | Update a recurring expense |
| `PATCH` | `/api/recurring-expenses/:id` | Pause or resume a recurring expense |
| `DELETE` | `/api/recurring-expenses/:id` | Delete a recurring expense |
| `POST` | `/api/recurring-expenses/process` | Generate ledger entries for due recurring expenses |
| `GET` | `/api/debts` | List people and debt records with paid, remaining, and settled amounts |
| `POST` | `/api/debts` | Record an amount someone owes you or you owe them |
| `POST` | `/api/debts/:id/payments` | Record a partial or final payment |
| `DELETE` | `/api/debts/:id` | Delete a debt record and its payment history |

Debt records use `direction: "they-owe-me"` or `"i-owe-them"`. Each record retains its payment dates and amounts, derives its remaining balance and status, rejects payments dated before the debt record, and cannot be overpaid. Amounts are stored in INR and displayed in the selected currency.

```json
{
  "personName": "Asha",
  "direction": "they-owe-me",
  "amount": 120,
  "currency": "INR",
  "date": "2026-12-01",
  "description": "Shared travel costs"
}
```

Budget amounts must be positive and have no more than two decimal places. A budget is identified by its month and category; saving the same category again for that month updates its existing budget. Budgets use INR as their storage currency, like expenses.

The monthly remaining balance is the sum of category budgets minus **all** recorded expenses for that month. It can be negative when spending exceeds the combined limits. Each category's progress and threshold alerts use only expenses matching that category in the selected month. A category shows a warning at 75% utilization, a higher warning at 90%, and a critical alert at or above 100%.

The spending comparison uses the current calendar month and the preceding calendar month. Category and total percentage changes use the previous month's spending as the baseline; when the previous amount is zero, the UI labels the current spending as new instead of showing an undefined percentage. In-app alerts report positive month-over-month changes in total and category spending; every increase is surfaced, with no minimum threshold. An expense is highlighted as unusual when its category has at least three transactions across the two months and the individual amount is at least twice that category's median transaction. The alert explains the amount, median, and sample size. These alerts appear on the spending-comparison page; the app does not send push notifications. This is a simple spending signal, not a financial or fraud assessment.

Expense forecasting adds actual spending so far this month to an estimate for the remaining days. The estimate uses the average daily total for up to the three preceding calendar months with recorded expenses; if no prior month has tracked expenses, it extends the current month's pace instead. Category projections use the same history, while categories without prior spending history include only their current-month actuals. Potential savings are shown only when the current month has budgets, and mean projected budget headroom—not savings calculated from income. With no usable expense history, the forecast and potential savings remain unavailable.

The financial assistant answers locally by default. It can answer the largest-category question using this month's expenses, treat “last week” as the previous Monday–Sunday calendar week, and suggest general ways to review this month's top spending categories. For broader questions, explicitly enable Gemini for that request in the UI. The opted-in request sends the question and a summary of the last three months' totals and category totals, current-month budget amounts, and aggregate savings-goal progress to Google's Gemini API. It does not send transaction descriptions, IDs, or exact transaction dates. Gemini responses are not written to SpendWise data files. Review Google's Gemini API terms and data handling before enabling this option. Without `GEMINI_API_KEY`, the Gemini option is unavailable and local answers continue to work.

Savings goals are tracked separately from expenses. Enter a goal name, target amount, deadline, and optional saved-to-date amount. Update the saved amount manually whenever you add to the goal; goals do not automatically link to expenses or budgets. Goal amounts are stored in INR and displayed in the selected currency. For an active goal, the app divides the remaining amount by the number of calendar months from the current month through the deadline month, including both months, and rounds up to the nearest paise. A completed goal needs no further monthly saving; an incomplete goal past its deadline is marked overdue.

The expense calendar defaults to the current month and shows each day's expense total. It marks a day high-spending when its total is at least 1.5 times the month's average per calendar day, including days with no expenses. Recurring patterns are detected across all recorded expense history when the same description and category appear on at least three dates on a weekly (6–8 day interval) or monthly (27–32 day interval) cadence, with amounts within 15% of their median. This is a heuristic; it will not infer recurring expenses with a missing description or inconsistent dates.

Create or update a goal with amounts in the selected currency (the API defaults to INR if `currency` is omitted). The saved amount may be zero but cannot exceed the target.

```json
{
  "name": "Laptop",
  "targetAmount": 1200,
  "savedAmount": 400,
  "currency": "USD",
  "deadline": "2027-03-31"
}
```

The API stores goal amounts as integer paise and returns `targetAmount` and `savedAmount` in INR. Goal responses include a `plan` with `status`, `monthsRemaining`, and `monthlyCents`.

Recurring expenses are schedules, not automatically created at server startup. Use the recurring-expenses page or `POST /api/recurring-expenses/process` to generate every due entry up to the current date. Processing advances each active schedule while preventing the same date from being generated twice. Paused schedules remain in the ledger and produce no entries until resumed.

### Create an expense

Send a JSON body. `currency` is optional and defaults to `INR`.

```json
{
  "amount": 10,
  "currency": "USD",
  "category": "Food",
  "date": "2026-11-12",
  "description": "Lunch"
}
```

The server validates the amount, currency, category, date, description, optional note, and optional `expenseType` (`valuable` or `poor`). Notes are limited to 500 characters. Amounts must be positive and have no more than two decimal places. The browser requires a value label for newly entered or edited expenses; older records without a label remain unclassified. The overview shows separate all-time and current-calendar-month pie charts comparing total amounts in each group; each non-zero slice is labeled with its percentage, and each chart shows its transaction counts and amounts. A successful response contains the generated expense ID, timestamps, and amount converted to INR. Each ledger entry has a downloadable HTML expense slip showing the transaction details; the slip can be printed or saved as PDF from the browser.

## Project structure

```text
public/
  index.html              Application page
  page-route.js           Sets the page view based on the URL path
  styles.css              Layout and responsive styling
  app.js                  Browser behavior and API requests
api/
  index.js                Vercel serverless API entry point
vercel.json               Vercel API and page routing
flask_frontend.py         Flask template server and Node API proxy
requirements.txt          Python dependencies for the Flask frontend
server/
  server.js               Server entry point and configuration
  app.js                  HTTP API routes and static file serving
  validation.js           Expense input validation
  store.js                Expense operations with local or injected storage
  budget-store.js         Monthly category budget persistence
  spending-comparison.js Month-over-month totals, category changes, and outlier detection
  expense-forecast.js    Current-month total and category spending projections
  financial-assistant.js Local question intent and spending summaries
  gemini-assistant.js     Optional Gemini API client (server-side)
  savings-goal-store.js   Savings goal persistence
  savings-goal-plan.js    Monthly savings plan calculations
  debt-store.js           Personal debt and payment history persistence
  recurring-expense-store.js Weekly and monthly recurring expense schedules
  supabase.js             Supabase Auth and per-user Postgres storage
  expense-calendar.js     Daily totals, high-spend flags, and recurring patterns
  exchange-rates.js       Rate fetching, validation, caching, and fallback
test/
  app.test.js             API, validation, persistence, and rate tests
  test_flask_frontend.py  Flask rendering and API proxy tests
data/
  exchange-rates.json     Local rate cache (created at runtime)
supabase/
  migrations/             Postgres schema and row-level security policies
package.json              Start and test scripts
```

The migration creates cloud storage for new account data. Existing records in local JSON files are **not automatically imported** into Supabase. `data/` is used for the exchange-rate cache and temporary local test storage.

## Data, privacy, and limitations

- Account data is stored in Supabase Postgres and protected by row-level security. The Node server uses the anon/publishable key, never a service-role key.
- Guests can browse with empty data, but all account-data changes require authentication. The API also checks the browser origin on authentication and data mutations.
- Existing local JSON expense, budget, savings-goal, debt, and recurring-expense data is not imported automatically; there is not yet an import/export flow.
- Supabase project backups, account recovery, email delivery, and production HTTPS must be configured and monitored for deployment. Exchange-rate cache files remain local to the server.
- There is no automatic background recurring-expense processing or report generation yet. Recurring schedules must be processed manually from the app or API. Existing-history recurring patterns are detected separately and do not create schedules.

Protect the computer and the `data/` directory as you would any file containing personal financial information.

## License

Released under the MIT License. See [LICENSE](./LICENSE).
