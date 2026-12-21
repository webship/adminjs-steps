/**
 * @file The list of a resource: search and filters, sort, pages, reading its rows, choosing rows and deleting them
 * all at once, and the actions of a row.
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./admin-helpers');

/** Whether the filters of the list are in view (the drawer slides in from the side). */
async function drawerInView(world) {
  const drawer = world.page.locator(h.sel(world, 'admin filter drawer'));
  if (!(await drawer.count())) return false;
  return drawer.first().evaluate((d) => {
    const r = d.getBoundingClientRect();
    return r.width > 0 && r.left < window.innerWidth - 1 && r.right > 1 && getComputedStyle(d).visibility !== 'hidden';
  });
}

/** Opens the filters of the list with the "Filter" button, unless they are open. */
async function openFilters(world) {
  await h.listReady(world);
  if (await drawerInView(world)) return;
  const button = world.page.locator(h.sel(world, 'admin filter button'));
  await h.shown(world, button, {
    message: 'The list offers no filters.',
    hint: 'the resource sets no filter properties; open a list that has a "Filter" button.',
  });
  await h.clickLocator(world.page, button, 'Filter', { world });
  await h.eventually(world, () => drawerInView(world), Boolean, {
    message: 'The filters did not open after "Filter".',
    hint: 'set "admin filter drawer" in worldParameters.selectors.css when the admin draws its filters differently.',
  });
}

/** Applies the filters (or resets them) and closes them, then waits until the list shows what it asked for. */
async function applyFilters(world, button) {
  const page = world.page;
  const drawer = page.locator(h.sel(world, 'admin filter drawer'));
  const before = page.url();
  await h.clickLocator(page, drawer.getByRole('button', { name: button, exact: true }), button, { world });
  await h.eventually(world, () => page.url(), (url) => url !== before || button === 'Reset', {
    message: `The list did not change after "${button}".`,
    found: (url) => `the address stayed ${url}`,
    hint: 'enter a filter first: When I filter the list by "Title" with "…"',
  });
  if (await drawerInView(world)) {
    await h.clickLocator(page, page.locator(h.sel(world, 'admin filter close')), 'the close button of the filters', { world });
    await h.eventually(world, async () => !(await drawerInView(world)), Boolean, {
      message: 'The filters did not close.',
      hint: 'set "admin filter close" in worldParameters.selectors.css to the button that closes them.',
    });
  }
  await h.listReady(world);
}

/**
 * Search the list for a text: the list's filter on the field its records are named by (a book's title), a part of
 * the text, any letter case.
 *
 * Example #1: When I search the list for "tide"
 * Example #2: When I search the list for "Harbours"
 * Example #3: And we search the list for "The"
 * Example #4: When search the list for "letters"
 * Example #5: When I search the list for "Webship Test"
 */
When(/^(?:I |we )*search the list for "([^"]*)"$/, async function (text) {
  const resource = await h.currentResource(this);
  await openFilters(this);
  const section = this.page.locator(`[data-testid="property-filter-${resource.titleProperty}"]`);
  await h.shown(this, section, {
    message: `The list offers no filter on the field its records are named by ("${resource.titleProperty}").`,
    hint: 'filter by a field the list offers: When I filter the list by "…" with "…"',
  });
  const label = h.clean(await section.locator('label').first().innerText()).replace(/^\*\s*/, '');
  await h.enterValue(this, label, text, 'filter');
  await applyFilters(this, 'Apply changes');
});

/**
 * Filter the list by a field: a part of a text for a text field, an option for a list (a reference to another record,
 * a list of values), a number for a number field. Filters given one after the other add up.
 *
 * Example #1: When I filter the list by "Status" with "Draft"
 * Example #2: When I filter the list by "Author" with "Basil Fernwood"
 * Example #3: And we filter the list by "Category" with "Science"
 * Example #4: When filter the list by "Title" with "tide"
 * Example #5: When I filter the list by "Pages" with "132"
 */
When(/^(?:I |we )*filter the list by "([^"]*)" with "([^"]*)"$/, async function (label, value) {
  await openFilters(this);
  await h.enterValue(this, label, value, 'filter');
  await applyFilters(this, 'Apply changes');
});

/**
 * Take every filter off the list (the "Reset" button of the filters).
 *
 * Example #1: When I reset the filters
 * Example #2: And we reset the filters
 * Example #3: When reset the filters
 * Example #4: Then I reset the filters
 * Example #5: Given I reset the filters
 */
When(/^(?:I |we )*reset the filters$/, async function () {
  await openFilters(this);
  await applyFilters(this, 'Reset');
  await h.eventually(this, () => this.page.url(), (url) => !/[?&]filters\./.test(url), {
    message: 'The list kept its filters after "Reset".',
    found: (url) => `the address ${url}`,
    hint: 'check that the filters offer a "Reset" button.',
  });
});

/**
 * Sort the list by a column, by its header: ascending or descending (ascending when the step says neither). The step
 * presses the header until the list is in that order.
 *
 * Example #1: When I sort the list by "Title"
 * Example #2: When I sort the list by "Pages" descending
 * Example #3: And we sort the list by "Title" ascending
 * Example #4: When sort the list by "Id" descending
 * Example #5: When I sort the list by "Status" ascending
 */
When(/^(?:I |we )*sort the list by "([^"]*)"(?: (ascending|descending))?$/, async function (column, given) {
  const direction = given || 'ascending';
  await h.listReady(this);
  const header = h.table(this).locator('thead a').filter({ hasText: h.wholeText(column) });
  await h.shown(this, header, {
    message: `The list has no column "${column}" to sort by.`,
    found: async () => `the columns ${h.quoted(await h.visibleTexts(h.table(this).locator('thead a')))}`,
    hint: 'name a column by its header, as the list shows it.',
  });
  // At most two presses: the first sorts by the column (ascending), the second turns the order.
  for (const press of [1, 2]) {
    const state = await h.sortState(this);
    if (state && state.column === column && state.direction === direction) return;
    const before = this.page.url();
    await h.clickLocator(this.page, header, `the header "${column}" (press ${press})`, { world: this });
    await h.eventually(this, () => this.page.url(), (url) => url !== before, {
      message: `The list did not sort after its header "${column}" was pressed.`,
      hint: 'a column the resource does not sort by has no link in its header.',
    });
    await h.listReady(this);
  }
  const state = await h.sortState(this);
  if (!state || state.column !== column || state.direction !== direction) {
    throw h.failure(this.page, `The list is not sorted by "${column}" ${direction}.`, {
      found: state ? `it is sorted by "${state.column}" ${state.direction}` : 'no column shows the sort mark',
      hint: 'check that the column can be sorted by.',
    });
  }
});

/**
 * The list is sorted by a column, in an order: the header shows the sort mark and the rows of the page read in that
 * order (numbers as numbers, texts by letter).
 *
 * Example #1: Then the list should be sorted by "Title" ascending
 * Example #2: Then the list should be sorted by "Pages" descending
 * Example #3: And the list should be sorted by "Id" ascending
 * Example #4: Then list should be sorted by "Title" descending
 * Example #5: Then the list should be sorted by "Status" ascending
 */
Then(/^(?:the )*list should be sorted by "([^"]*)" (ascending|descending)$/, async function (column, direction) {
  await h.listReady(this);
  const state = await h.sortState(this);
  if (!state || state.column !== column || state.direction !== direction) {
    throw h.failure(this.page, `The list is not sorted by "${column}" ${direction}.`, {
      found: state ? `the header says "${state.column}" ${state.direction}` : 'no column shows the sort mark',
      hint: `sort it first: When I sort the list by "${column}" ${direction}`,
    });
  }
  const values = (await h.listRows(this)).map((r) => r.cells[column]).filter((v) => v !== undefined);
  const numeric = values.every((v) => v !== '' && !Number.isNaN(Number(v)));
  const sorted = values.slice().sort((a, b) => (numeric ? Number(a) - Number(b) : a.localeCompare(b)));
  if (direction === 'descending') sorted.reverse();
  if (sorted.join('\u0000') !== values.join('\u0000')) {
    throw h.failure(this.page, `The rows are not in ${direction} order of "${column}".`, {
      found: `the column reads ${h.quoted(values)}`,
      hint: 'the order of the page is checked, not of the other pages.',
    });
  }
});

/**
 * The list shows (or does not show) a row whose cells hold these values, one column header and its value a line. Only the columns the table
 * names are compared; a cell matches when it reads the value whole, white space collapsed.
 *
 * Example #1: Then the list should have a row with:
 *   | Title  | Salt and Iron |
 *   | Status | Draft         |
 * Example #2: Then the list should not have a row with:
 *   | Title | Webship Test Book |
 * Example #3: And the list should have a row with:
 *   | Title  | Small Stars     |
 *   | Author | Ada Brightwater |
 * Example #4: Then list should have a row with:
 *   | Category | Science |
 * Example #5: Then the list should have a row with:
 *   | Title | A Map of Tides |
 *   | Pages | 220            |
 */
Then(/^(?:the )*list should( not)* have a row with:$/, async function (not, dataTable) {
  const raw = dataTable.raw();
  const wanted = {};
  // One column and its value per line of the table: | Title | Salt and Iron |
  for (const [column, value] of raw) wanted[column] = value;
  const matches = (row) => Object.keys(wanted).every((k) => h.clean(row.cells[k]) === h.clean(wanted[k]));
  await h.listReady(this);
  await h.eventually(this, () => h.listRows(this), (rows) => rows.some(matches) === !not, {
    message: not ? 'The list has a row it should not have.' : 'The list has no such row.',
    found: (rows) => (rows.length ? `the rows ${rows.slice(0, 10).map((r) => `"${r.text}"`).join(', ')}` : 'no rows'),
    hint: `the columns are ${h.quoted(Object.keys(wanted))}; name them by their headers, and give each value whole.`,
  });
});

/**
 * The list counts a number of records (the number beside its heading: all the records the filters keep, on every
 * page).
 *
 * Example #1: Then the list should count 12 records
 * Example #2: Then the list should count 1 record
 * Example #3: And the list should count 3 records
 * Example #4: Then list should count 0 records
 * Example #5: Then the list should count 4 records
 */
Then(/^(?:the )*list should count (\d+) records?$/, async function (wanted) {
  await h.listReady(this);
  await h.eventually(this, () => h.listCount(this), (n) => n === Number(wanted), {
    message: `The list does not count ${wanted} record${Number(wanted) === 1 ? '' : 's'}.`,
    found: (n) => `it counts ${n}`,
    hint: 'a filter keeps only some records: When I reset the filters',
  });
});

/**
 * The page of the list shows a number of rows (one page of the records).
 *
 * Example #1: Then the list should show 10 rows
 * Example #2: Then the list should show 2 rows
 * Example #3: And the list should show 1 row
 * Example #4: Then list should show 0 rows
 * Example #5: Then the list should show 3 rows
 */
Then(/^(?:the )*list should show (\d+) rows?$/, async function (wanted) {
  await h.listReady(this);
  await h.eventually(this, () => h.listRows(this), (rows) => rows.length === Number(wanted), {
    message: `The page of the list does not show ${wanted} row${Number(wanted) === 1 ? '' : 's'}.`,
    found: (rows) => `it shows ${rows.length}`,
    hint: 'a page shows ten rows at most: When I go to page 2 of the list',
  });
});

/**
 * Go to a page of the list with its page buttons, and wait for its rows.
 *
 * Example #1: When I go to page 2 of the list
 * Example #2: When I go to page 1 of the list
 * Example #3: And we go to page 2 of the list
 * Example #4: When go to page 1 of the list
 * Example #5: When I go to page 3 of the list
 */
When(/^(?:I |we )*go to page (\d+) of the list$/, async function (number) {
  await h.listReady(this);
  const button = this.page.getByRole('button', { name: number, exact: true });
  await h.shown(this, button, {
    message: `The list has no page ${number}.`,
    found: async () => `the page buttons ${h.quoted(await h.visibleTexts(this.page.locator('button').filter({ hasText: /^\s*\d+\s*$/ })))}`,
    hint: 'a list of ten records or fewer has one page.',
  });
  const before = this.page.url();
  await h.clickLocator(this.page, button, `page ${number}`, { world: this });
  await h.eventually(this, () => this.page.url(), (url) => url !== before || (number === '1' && !/[?&]page=/.test(url)), {
    message: `The list did not go to page ${number}.`,
    hint: 'check the page buttons under the list.',
  });
  await h.listReady(this);
});

/**
 * Open a record from the list by its row (a cell of it, whole): the record's page shows.
 *
 * Example #1: When I open the row "Salt and Iron"
 * Example #2: When I open the row "Basil Fernwood"
 * Example #3: And we open the row "Fiction"
 * Example #4: When open the row "Webship Test Book"
 * Example #5: When I open the row "A Map of Tides"
 */
When(/^(?:I |we )*open the row "([^"]*)"$/, async function (name) {
  const row = await h.rowNamed(this, name);
  // A cell of plain text opens the record; a cell with a link opens what the link names.
  const cell = row.locator('td[data-property-name]').filter({ hasNot: this.page.locator('a') }).first();
  await h.clickLocator(this.page, cell, `the row "${name}"`, { world: this });
  await h.shown(this, this.page.locator(h.sel(this, 'admin show field')), {
    message: `The record of the row "${name}" did not open.`,
    hint: 'check the row opens its record when it is pressed.',
  }, 'page');
});

/**
 * Run an action of a row from its menu of actions (Show, Edit, Delete, or an action of the resource's own). The menu
 * opens when the pointer is over its button, as for a person.
 *
 * Example #1: When I choose the "Edit" action of the row "Salt and Iron"
 * Example #2: When I choose the "Publish" action of the row "Webship Test Book"
 * Example #3: And we choose the "Delete" action of the row "Webship Test Book"
 * Example #4: When choose the "Show" action of the row "Small Stars"
 * Example #5: When I choose the "Unpublish" action of the row "Webship Test Book"
 */
When(/^(?:I |we )*choose the "([^"]*)" action of the row "([^"]*)"$/, async function (action, name) {
  const row = await h.rowNamed(this, name);
  const menu = row.locator(h.sel(this, 'admin row actions'));
  await h.shown(this, menu, { message: `The row "${name}" has no menu of actions.`, hint: 'check the resource gives its rows actions.' });
  await h.pointAt(this, menu, {
    message: `The menu of actions of the row "${name}" did not open: the pointer could not rest on its button.`,
    hint: 'check that nothing covers the row.',
  });
  const item = row.locator('a[data-testid^="action-"]').filter({ hasText: h.wholeText(action) });
  await h.shown(this, item, {
    message: `The row "${name}" offers no action "${action}".`,
    found: async () => `the actions ${h.quoted(await h.visibleTexts(row.locator('a[data-testid^="action-"]')))}`,
    hint: 'an action the account may not run is not offered; name an action as the menu shows it.',
  });
  await h.clickLocator(this.page, item, action, { world: this });
  await this.smartSettle();
});

/**
 * Select a row of the list by a cell of it (whole), or every row of the page, with the check box a person sees.
 *
 * Example #1: When I select the row "Webship Test Book"
 * Example #2: When I select all the rows
 * Example #3: And we select the row "Webship Test Second Book"
 * Example #4: When select the row "Salt and Iron"
 * Example #5: When I select all the rows
 */
When(/^(?:I |we )*select (?:the row "([^"]*)"|all the rows)$/, async function (name) {
  const page = this.page;
  const scope = name ? await h.rowNamed(this, name) : (await h.listReady(this), h.table(this).locator('thead tr'));
  const input = scope.locator('td:first-child input[type="checkbox"]').first();
  try {
    await input.waitFor({ state: 'attached', timeout: h.waitBudget(this, 'lookup') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    throw h.failure(page, 'The list offers no check boxes to select rows.', {
      hint: 'the list gives check boxes only to an account that may run an action on several rows: Given I am logged in as "administrator"',
    });
  }
  if (await input.isChecked()) return;
  // The box a person sees is drawn over the check box of the row, with no label: pressing it checks the box
  // (setChecked handles a covering label only: webship/webship-js#788).
  await h.clickLocator(page, scope.locator(h.sel(this, 'admin row check box')), name ? `the check box of the row "${name}"` : 'the check box of every row', { world: this });
  await h.eventually(this, () => input.isChecked(), Boolean, {
    message: `The ${name ? `row "${name}"` : 'rows'} did not get selected.`,
    hint: 'set "admin row check box" in worldParameters.selectors.css to the box the list draws.',
  });
});

/**
 * The list counts a number of selected rows (the line over the table: "Selected (2)").
 *
 * Example #1: Then the selection should count 1 row
 * Example #2: Then the selection should count 2 rows
 * Example #3: And the selection should count 10 rows
 * Example #4: Then selection should count 1 row
 * Example #5: Then the selection should count 3 rows
 */
Then(/^(?:the )*selection should count (\d+) rows?$/, async function (wanted) {
  const caption = h.table(this).locator(h.sel(this, 'admin selection'));
  await h.eventually(this, async () => ((await caption.count()) ? h.clean(await caption.first().innerText()) : ''), (text) => new RegExp(`\\(${wanted}\\)`).test(text), {
    message: `The selection does not count ${wanted} row${Number(wanted) === 1 ? '' : 's'}.`,
    found: (text) => (text ? `it reads "${text}"` : 'no row is selected'),
    hint: 'select rows first: When I select the row "…"',
  });
});

/**
 * Delete the selected rows all at once: "Delete all" over the table, then the button of the page that lists them
 * ("Confirm the removal of 2 records"). The list shows again, with the admin's notice.
 *
 * Example #1: When I delete the selected rows
 * Example #2: And we delete the selected rows
 * Example #3: When delete the selected rows
 * Example #4: Then I delete the selected rows
 * Example #5: When I delete the selected rows
 */
When(/^(?:I |we )*delete the selected rows$/, async function () {
  const page = this.page;
  const caption = h.table(this).locator(h.sel(this, 'admin selection'));
  await h.shown(this, caption, { message: 'No row is selected to delete.', hint: 'select rows first: When I select the row "…"' });
  const deleteAll = caption.locator('[data-testid="action-bulkDelete"]');
  await h.shown(this, deleteAll, {
    message: 'The selection offers no way to delete the rows.',
    found: async () => `it offers ${h.quoted(await h.visibleTexts(caption.locator('a, button')))}`,
    hint: 'an account that may not delete is not offered "Delete all": Given I am logged in as "administrator"',
  });
  await h.clickLocator(page, deleteAll, 'Delete all', { world: this });
  const confirm = page.getByRole('button', { name: /^Confirm the removal of \d+ records?$/ });
  await h.shown(this, confirm, {
    message: 'The page that confirms the removal did not show.',
    hint: 'check "Delete all" opens the list of the records to remove.',
  }, 'page');
  await h.clickLocator(page, confirm, 'Confirm the removal', { world: this });
  await h.shown(this, page.locator(h.sel(this, 'admin notice')), {
    message: 'The admin said nothing after the removal.',
    hint: 'check the account may delete the records.',
  }, 'step');
  await this.smartSettle();
});
