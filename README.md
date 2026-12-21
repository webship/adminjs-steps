<p align="center"><img src="https://raw.githubusercontent.com/webship/adminjs-steps/2.0.x/assets/logo.svg" alt="AdminJS logo" width="120"></p>

# adminjs-steps

[![Test](https://github.com/webship/adminjs-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/adminjs-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/adminjs-steps) · [GitHub](https://github.com/webship/adminjs-steps) · [Issues](https://github.com/webship/adminjs-steps/issues) · [Changelog](https://github.com/webship/adminjs-steps/blob/2.0.x/CHANGELOG.md) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for testing admin panels made with AdminJS (7.x), the auto-generated admin panel for
Node.js apps, with [webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on
Playwright and Cucumber-js. The pack covers what the admin panel gives every app it is added to:

- **the session**: the sign-in page of its authenticated router and its refusal, who is signed in (the account box at
  the top of the page), signing out from the account menu;
- **the frame**: the dashboard and its cards, the sidebar (shown on a narrow window, its groups opened), a resource's
  list by its name;
- **lists**: search, filters (a text, a list of values, a reference to another record), sort by a column in either
  order, pages, the rows and their cells (read by column header), the number of records the list counts, a row opened,
  the menu of actions of a row;
- **records**: the new and edit forms (text fields, and the pickers of a reference or a list of values chosen the way
  a person chooses), the errors under the fields, saving, the page that shows a record, the actions the page offers;
- **bulk delete**: rows selected with their check boxes, "Delete all", the page that confirms the removal;
- **custom actions**: an action of the resource's own, with the question the admin asks before it;
- **notices**: the success, error and info notices after an action, and closing one.

Each step waits for what a person waits for (the rows of a list, the options of a picker, the notice after a save, the
question before an action). No step waits on the clock.

No step phrase names the system: a scenario reads `When I choose "Basil Fernwood" in the "Author" field` and
`Then I should see the success notice "Successfully created a new record"`.

AdminJS is under the MIT licence. The pack's test app (in [`site/`](site)) is our own code: a small library admin with
three resources (Books, Authors, Categories), made-up records, two accounts, the Publish and Unpublish actions of a
book, and a dashboard of its own.

CI builds that app with [DDEV](https://ddev.com) on the runner, runs the whole suite against it twice on every push and
pull request (Node.js 24 and 26), checks after each run that the app holds what it held before, then runs the
assertions that must fail. See [The test app](#the-test-app) and
[`.github/workflows/test.yml`](.github/workflows/test.yml).

## Logging in first

Most scenarios start by signing in, so these are the steps to know first:

| Step | What it does |
| --- | --- |
| `Given I log in as "editor"` | Signs in as an account of the users registry, by its handle, through the sign-in page; fails when the admin refuses it |
| `Given I am logged in as "editor"` | Reuses the session the account opened earlier in the run when the admin still knows it, else signs in |
| `When I try to log in as "editor" with a wrong password` / `… with the email "…" and the password "…"` | Sends the sign-in form and asserts nothing: for scenarios about the sign-in itself |
| `Then the login should be refused with "Wrong email and/or password"` | The refusal on the sign-in page |
| `Then I should be logged in as "editor"` / `Then I should be logged in` / `should not be logged in` | The account box shows the account's email |
| `When I log out` | The account menu, then "Log out" |

```gherkin
Scenario: An editor signs in and out
  Given I log in as "editor"
  Then I should be logged in as "editor"
  When I log out
  Then I should not be logged in
```

## From nothing to a green run

What the machine needs: Docker, [DDEV](https://ddev.com), git, and Node.js 24 or later with npm. The app runs in one
DDEV project (a web container, about 150 MB of memory).

**1. The app.** Either way makes the same app: the library admin of [`site/`](site), on AdminJS 7.8.17, with the
accounts `administrator@example.com` and `editor@example.com` (see [The test app](#the-test-app)).

The pack's own build script (the one CI runs) makes it in a DDEV project; its accounts have the password
`dD.123123ddd`:

```bash
git clone https://github.com/webship/adminjs-steps.git
SITE_DIR="$PWD/adminjs-site" adminjs-steps/.github/scripts/build-ddev-site.sh
```

The app answers at `https://adminjssteps.ddev.site/admin`.

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its plugin for this
admin panel builds the same app in a sites folder and wires this pack into the testing setup of the site. Its accounts
are the same two, with the workspace's shared password. A new workspace has the `dev/` sites folder:

```bash
bash core/scripts/plugins.sh --require @webship.co/workspace-adminjs --with-needs
bash core/scripts/plugins.sh --activate adminjs --with-needs
bash core/scripts/plugins.sh --install adminjs
bash dev/cmd-adminjs-project.sh adminjssite --install --add-users
bash dev/cmd-tools-testing.sh adminjssite --run
```

That app answers at `https://adminjssite.ddev.site/admin`.

**2. A test project.**

```bash
mkdir admin-tests && cd admin-tests
npm init -y
npm install --save-dev webship-js @webship-js/adminjs-steps
npx init-webship-js
```

**3. `cucumber.js`.** Add the pack's step definitions after webship-js's own, and give the world its parameters:

```javascript
requireModule: ['tsx/cjs'],
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/adminjs-steps/tests/step-definitions/**/*.js',
],
tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail',
worldParameters: {
  // The browser logs "Failed to load resource ... status of N" for a page a role may not open (403) and a record
  // that is not there (404).
  javascript: { mode: 'warn', levels: ['error'], ignore: 'status of (401|403|404)' },
  launchUrl: process.env.LAUNCH_URL || 'https://adminjssteps.ddev.site',
  // By handle; the username is the email the sign-in page asks for (WEBSHIP_USER_<HANDLE>_USERNAME and _PASSWORD
  // replace them).
  users: {
    administrator: { username: 'administrator@example.com', password: 'dD.123123ddd' },
    editor: { username: 'editor@example.com', password: 'dD.123123ddd' },
  },
  // The waits of the pack's steps, in milliseconds: an element about to be used, what a step waits to see after an
  // action, a page to load. WEBSHIP_WAIT_LOOKUP, WEBSHIP_WAIT_STEP and WEBSHIP_WAIT_PAGE win.
  timeouts: { lookup: 5000, step: 15000, page: 30000 },
  // The path the admin is mounted at under launchUrl (its rootPath); ADMIN_ROOT_PATH wins.
  admin: { rootPath: '/admin' },
  // … webship-js's own parameters (minWaitTime, screenshot …)
},
```

This repository's own [`cucumber.js`](cucumber.js) is a whole example.

**4. A feature.** Copy one of the pack's features (they ship in
`node_modules/@webship-js/adminjs-steps/tests/features/`) into your `tests/features/`, or write one:

```gherkin
@books
Feature: The books list
  Scenario: The list finds a book and shows its author
    Given I am logged in as "editor"
    When I open the "Books" list
    And I search the list for "tide"
    Then the list should count 1 record
    And the list should have a row with:
      | Title  | A Map of Tides  |
      | Author | Ada Brightwater |
```

**5. Run.** Set `LAUNCH_URL` to the app's address (the default is the build script's), and run:

```bash
LAUNCH_URL=https://adminjssteps.ddev.site npx cucumber-js
LAUNCH_URL=https://adminjssite.ddev.site npx cucumber-js        # the Workspace's app
npx cucumber-js tests/features/lists.feature                    # one feature
CUCUMBER_TAGS=@books npx cucumber-js                            # one tag
```

## Install

```bash
npm install --save-dev webship-js @webship-js/adminjs-steps
```

Then add its steps to `cucumber.js`, after those of webship-js, as in [From nothing to a green run](#from-nothing-to-a-green-run).

The pack shares no phrase with webship-js, and loads beside the visual comparison pack (`@webship-js/diffy-steps`).
Packs for other systems use some of the same words (`I log out`, `I should be logged in as "…"`, `I enter "…" in the "…"
field`, `the list should count … records`): a project that tests two systems loads each pack in a profile of its own.

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the
[`@webship.co/workspace-adminjs`](https://github.com/webship/workspace-adminjs) plugin builds the app and wires this
pack into its tests: see [its Install section](https://github.com/webship/workspace-adminjs#install).

## Steps

Each step's JSDoc in [`tests/step-definitions/`](tests/step-definitions) gives five ways to write it and what it says
when it fails.

### The frame

| Step | What it does |
| --- | --- |
| `When I open the dashboard` | The home page of the admin, once it has drawn what it holds |
| `Then the "Books" card should show "12"` / `should not show` | The box around a heading of the dashboard holds a text |
| `When I open the "Books" list` | A resource's list by the name the menu shows it with |
| `When I open "Authors" from the sidebar` | Shows the sidebar on a narrow window, opens its group, follows the link |
| `Then I should see the success notice "Successfully created a new record"` / `the error notice` / `the notice` / `should not see` | A notice of the admin, of a kind when the step names one |
| `When I close the notice "…"` | The notice's close button |
| `Then the admin should ask "Do you really want to remove this item?"` | The question the admin asks before an action |
| `When I confirm the action` / `When I cancel the action` | The answer to that question |

### Lists

| Step | What it does |
| --- | --- |
| `When I search the list for "tide"` | The list's filter on the field its records are named by (a part, any letter case) |
| `When I filter the list by "Status" with "Draft"` / `… by "Author" with "Basil Fernwood"` | A filter: a text, an option of a list, a record of a reference |
| `When I reset the filters` | Every filter off |
| `When I sort the list by "Title"` / `… "Pages" descending` | Presses the header until the list is in that order |
| `Then the list should be sorted by "Title" ascending` | The header's mark, and the rows of the page in that order |
| `Then the list should have a row with:` and a table of `\| column \| value \|` lines / `should not have` | A row holding those cells, by column header |
| `Then the list should count 12 records` / `Then the list should show 10 rows` | The count beside the list's heading / the rows of the page |
| `When I go to page 2 of the list` | A page button |
| `When I open the row "Salt and Iron"` | The record of a row |
| `When I choose the "Publish" action of the row "Winter Letters"` | An action of the row's menu (it opens when the pointer is over it) |
| `When I select the row "…"` / `When I select all the rows` / `Then the selection should count 2 rows` | The check boxes of the rows |
| `When I delete the selected rows` | "Delete all", then the button that confirms the removal |

### Records

| Step | What it does |
| --- | --- |
| `When I open the new "Books" form` | The form of a new record |
| `When I enter "Webship Test Book" in the "Title" field` | Types into a text field, found by its label (with or without the "*" of a required field) |
| `When I choose "Basil Fernwood" in the "Author" field` | Types into a picker (a reference, a list of values) and picks the option |
| `Then the "Author" field should hold "Basil Fernwood"` / `should not hold` | The text of a box, the option of a picker |
| `When I save the record` | "Save", then the admin's notice |
| `Then the "Title" field should show the error "…"` / `Then the "Summary" field should not show an error` | The error under a field |
| `Then the record should show "Draft" as the "Status"` / `should not show` | A field of the record's page |
| `When I run the "Publish" action` | An action of the page's header (Edit, Delete, the resource's own) |
| `Then the page should offer the "Publish" action` / `should not offer` | The actions the page offers, which depend on the account and the record |
| `Given there is no "Books" record "Webship Test Book"` | Removes such records through the admin's own API, with the session of the account: a scenario's clean-up |

## Rules of a suite

- **Accounts are configuration.** The build makes them; a scenario never creates or deletes one.
- **What a scenario makes, it removes**: a record is deleted at the end of its scenario, an action it runs is undone.
  Name records "Webship Test …", and start a scenario that makes one with `Given there is no "Books" record "…"`, so a
  run that stopped half way leaves nothing a second run trips on.
- **The made-up records of the build are read, never changed** (a scenario that publishes a draft takes it back).

## What the admin does that a suite meets

- A new record goes to the end of the list (sorted by id): search the list for it rather than read the first page.
- After a save the admin opens the list, not the record: open the row to read the record.
- Its pickers are not the browser's own lists: a picker opens on a click and loads the records of a reference that
  match what is typed. The steps choose the way a person does.
- The labels of the sign-in form are not tied to their fields: the email and the password are found by their
  placeholders.
- The check box of a row is drawn over the real one; the steps press what a person sees.
- An account that may not run an action is not offered it: the button, the row's menu item and the check boxes of the
  rows (for "Delete all") are left out.
- Required fields carry the browser's own `required`: the browser keeps back a form with one empty, and the admin says
  nothing. The admin's own errors come for the rest (a title taken, a number too small, a picker left empty).
- A notice closes itself a few seconds after it shows.

## Users and roles

| User | Email | What they can do |
| --- | --- | --- |
| `administrator` | `administrator@example.com` | Everything: create, edit, delete, Delete all, Publish and Unpublish |
| `editor` | `editor@example.com` | Create and edit records; no delete, no Delete all, no Publish or Unpublish |

## The test app

The build script [`.github/scripts/build-ddev-site.sh`](.github/scripts/build-ddev-site.sh) makes the app in a DDEV
project of type `generic` (no database container), Node.js 24, the web container capped at 1 GB:

1. the files of [`site/`](site) at the project's root, and their packages from `site/package-lock.json` (AdminJS
   7.8.17, its Express plugin 6.1.1, Express 4);
2. the app, served in production mode by a daemon of the web container on port 3000 (the router sends the project's
   address there); it bundles its dashboard component once, as it starts;
3. the two accounts, written by `site/bin/accounts.mjs` from a file only its owner may read, kept as scrypt hashes.

The app ([`site/server.mjs`](site/server.mjs)):

- Books (title, author, category, status, pages, summary), Authors (name, email, bio) and Categories (name,
  description) in the pack's own JSON store (`site/store/json-store.mjs`, an adapter of the admin's own kind), seeded
  from [`site/seed.json`](site/seed.json): 12 books (9 published, 3 drafts), 4 authors, 3 categories;
- the checks of a record: required fields, a title or a name taken, at least 1 page, a status of the list;
- the Publish and Unpublish actions of a book (the administrator's only), each with a question first and a notice
  after;
- the dashboard (`site/components/dashboard.jsx`): the number of books, published books, drafts, authors and
  categories, each with a link to its list;
- the sign-in of the Express plugin's authenticated router, with a session cookie; the accounts are read at each
  sign-in.

Settings: `PROJECT_NAME`, `SITE_DIR`, `ACCOUNT_PASSWORD`, `MEMORY_LIMIT`, `START_LOCK`; `ACCOUNTS_ONLY=1` makes the
accounts again, `REMOVE_ACCOUNTS=1` removes them, `COUNTS_ONLY=1` prints what the app holds.

Without DDEV, the app runs on the host's Node.js 24 or later: `cd site && npm ci && npm start` (port 3000; `PORT` and
`DATA` change it), then the accounts with `node bin/accounts.mjs add <file>`, and `LAUNCH_URL=http://localhost:3000`.

## Not covered

- File uploads (the upload feature), rich-text fields, array and mixed fields, the relations feature, the import and
  export feature, the logger and the other paid or separate features, sign-in through an outside identity provider,
  other languages than English, the dark theme.

## Licence

MIT, see [LICENSE](LICENSE).

---

Logo: the system's own mark, `lib/frontend/assets/images/logo-mini.svg` of the AdminJS 7.8.17 release (MIT), with its
view box fitted to the mark.
