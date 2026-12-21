/**
 * @file A record: the form that creates or edits it (text fields, lists to pick from, the errors under the fields),
 * saving it, the page that shows it, the actions it offers (Edit, Delete, the resource's own), and a clean-up step
 * that removes what a scenario made.
 */
const { When, Then, Given } = require('@cucumber/cucumber');
const h = require('./admin-helpers');

/**
 * Open the form of a new record of a resource, by the name the menu shows it with.
 *
 * Example #1: When I open the new "Books" form
 * Example #2: When I open the new "Authors" form
 * Example #3: And we open the new "Categories" form
 * Example #4: When open the new "Books" form
 * Example #5: Given I open the new "Books" form
 */
When(/^(?:I |we )*open the new "([^"]*)" form$/, async function (name) {
  const resource = await h.resourceNamed(this, name);
  await h.gotoUrl(this.page, h.resolveUrl(this.parameters.launchUrl, `${resource.href}/actions/new`));
  await this.smartSettle();
  await h.shown(this, this.page.locator(h.sel(this, 'admin edit field')), {
    message: `The form of a new "${name}" record did not show.`,
    found: async () => `the headings ${h.quoted(await h.visibleTexts(this.page.getByRole('heading')))}`,
    hint: 'an account that may not create records of this resource is not given the form.',
  }, 'page');
});

/**
 * Enter a text into a field of the form, by its label (a text box or a text area). "" empties it.
 *
 * Example #1: When I enter "Webship Test Book" in the "Title" field
 * Example #2: When I enter "150" in the "Pages" field
 * Example #3: And we enter "A short summary." in the "Summary" field
 * Example #4: When enter "" in the "Pages" field
 * Example #5: When I enter "Webship Test Author" in the "Name" field
 */
When(/^(?:I |we )*enter "([^"]*)" in the "([^"]*)" field$/, async function (value, label) {
  const field = await h.findField(this, label);
  if (field.kind === 'choice') {
    throw h.failure(this.page, `The field "${label}" is a list to pick from, not a text box.`, {
      hint: `pick from it: When I choose "${value}" in the "${label}" field`,
    });
  }
  await h.fillLocator(this.page, field.input, value, label);
});

/**
 * Pick an option of a list field, by its label: a reference to another record (the list loads the records that match
 * what is typed) or a list of values. The option is named as the list shows it.
 *
 * Example #1: When I choose "Basil Fernwood" in the "Author" field
 * Example #2: When I choose "Science" in the "Category" field
 * Example #3: And we choose "Draft" in the "Status" field
 * Example #4: When choose "Published" in the "Status" field
 * Example #5: When I choose "Ada Brightwater" in the "Author" field
 */
When(/^(?:I |we )*choose "([^"]*)" in the "([^"]*)" field$/, async function (option, label) {
  const field = await h.findField(this, label);
  if (field.kind !== 'choice') {
    throw h.failure(this.page, `The field "${label}" is not a list to pick from.`, {
      hint: `type into it: When I enter "${option}" in the "${label}" field`,
    });
  }
  await h.chooseOption(this.page, field.input, option, {
    world: this, name: label, hint: `use the text of an option as the list of "${label}" shows it, letter case included.`,
  });
});

/**
 * A field of the form holds a value (the text of a box, the option chosen in a list), or does not.
 *
 * Example #1: Then the "Title" field should hold "Webship Test Book"
 * Example #2: Then the "Author" field should hold "Basil Fernwood"
 * Example #3: And the "Status" field should hold "Draft"
 * Example #4: Then "Pages" field should not hold "0"
 * Example #5: Then the "Category" field should hold ""
 */
Then(/^(?:the )*"([^"]*)" field should( not)* hold "([^"]*)"$/, async function (label, not, value) {
  const field = await h.findField(this, label);
  await h.eventually(this, () => h.fieldValue(field), (have) => (h.clean(have) === h.clean(value)) === !not, {
    message: `The field "${label}" ${not ? 'holds' : 'does not hold'} "${value}".`,
    found: (have) => `it holds "${have}"`,
    hint: 'a list field reads as the option it shows; a text box as its text.',
  });
});

/**
 * Save the form ("Save"), then wait for what the admin says: a notice, and the errors under the fields when it refuses.
 *
 * Example #1: When I save the record
 * Example #2: And we save the record
 * Example #3: When save the record
 * Example #4: Then I save the record
 * Example #5: When I save the record
 */
When(/^(?:I |we )*save the record$/, async function () {
  const page = this.page;
  const form = page.locator('form').filter({ has: page.locator(h.sel(this, 'admin edit field')) });
  await h.shown(this, form, { message: 'There is no form of a record to save on this page.', hint: 'open a form first: When I open the new "Books" form' });
  await h.clickLocator(page, form.first().getByRole('button', { name: 'Save', exact: true }), 'Save', { world: this });
  await h.shown(this, page.locator(h.sel(this, 'admin notice')), {
    message: 'The admin said nothing after "Save".',
    found: async () => {
      const invalid = await form.first().locator('input:invalid, textarea:invalid').evaluateAll((els) => els.map((e) => e.name || e.id));
      return invalid.length ? `the browser keeps the form back: the fields ${invalid.map((n) => `"${n}"`).join(', ')} are required` : 'no notice';
    },
    hint: 'fill the fields the form marks with "*" first.',
  }, 'step');
  await this.smartSettle();
});

/**
 * A field of the form shows an error under it (a part of it, letter case included), or shows none.
 *
 * Example #1: Then the "Title" field should show the error "Another record already has this title."
 * Example #2: Then the "Author" field should show the error "Author is required."
 * Example #3: And the "Pages" field should show the error "Pages must be 1 or more."
 * Example #4: Then the "Title" field should not show an error
 * Example #5: Then "Status" field should show the error "Status is required."
 */
Then(/^(?:the )*"([^"]*)" field should (?:(not) show an error|show the error "([^"]*)")$/, async function (label, not, message) {
  const field = await h.findField(this, label);
  await h.eventually(this, () => h.fieldError(field), (error) => (not ? error === '' : error.includes(message)), {
    message: not ? `The field "${label}" shows an error.` : `The field "${label}" does not show the error "${message}".`,
    found: (error) => (error ? `it shows "${error}"` : 'no error under it'),
    hint: not ? 'correct the field first: When I enter "…" in the "…" field' : 'save the form first: When I save the record',
  });
});

/**
 * The page of a record shows a field with a value (the text beside its label, whole; a reference reads as the name of
 * the record it points to), or does not.
 *
 * Example #1: Then the record should show "Salt and Iron" as the "Title"
 * Example #2: Then the record should show "Basil Fernwood" as the "Author"
 * Example #3: And the record should show "Published" as the "Status"
 * Example #4: Then record should not show "Draft" as the "Status"
 * Example #5: Then the record should show "150" as the "Pages"
 */
Then(/^(?:the )*record should( not)* show "([^"]*)" as the "([^"]*)"$/, async function (not, value, label) {
  // The field first, with its own failure; then its value, read until it is the one wanted.
  await h.shownField(this, label);
  const read = async () => (await h.shownField(this, label)).value;
  await h.eventually(this, read, (have) => (h.clean(have) === h.clean(value)) === !not, {
    message: `The record ${not ? 'shows' : 'does not show'} "${value}" as the "${label}".`,
    found: (have) => `it shows "${have}"`,
    hint: 'open the record first: When I open the row "…"',
  });
});

/**
 * Run an action the page of a record (or a list) offers in its header: Edit, Delete, or an action of the resource's
 * own. An action that asks first leaves its question open for the next step (I confirm the action).
 *
 * Example #1: When I run the "Publish" action
 * Example #2: When I run the "Delete" action
 * Example #3: And we run the "Edit" action
 * Example #4: When run the "Unpublish" action
 * Example #5: When I run the "Create new" action
 */
When(/^(?:I |we )*run the "([^"]*)" action$/, async function (action) {
  const page = this.page;
  const actions = h.headerActions(this);
  const button = actions.filter({ hasText: h.wholeText(action) });
  await h.shown(this, button, {
    message: `The page offers no action "${action}".`,
    found: async () => `the actions ${h.quoted(await h.visibleTexts(actions))}`,
    hint: 'an action the account may not run, or that does not fit the record, is not offered.',
  });
  await h.clickLocator(page, button, action, { world: this });
  await this.smartSettle();
});

/**
 * The page offers an action in its header, or does not (an action the account may not run, or one that does not fit
 * the record, such as Publish on a published book).
 *
 * Example #1: Then the page should offer the "Publish" action
 * Example #2: Then the page should not offer the "Delete" action
 * Example #3: And the page should offer the "Unpublish" action
 * Example #4: Then page should not offer the "Publish" action
 * Example #5: Then the page should offer the "Edit" action
 */
Then(/^(?:the )*page should( not)* offer the "([^"]*)" action$/, async function (not, action) {
  const actions = h.headerActions(this);
  await h.shown(this, this.page.locator(h.sel(this, 'admin action header')), {
    message: 'The page has no header of actions.',
    hint: 'open a record or a list first: When I open the row "…"',
  }, 'page');
  await h.eventually(this, () => h.visibleTexts(actions), (names) => names.includes(action) === !not, {
    message: not ? `The page offers the action "${action}".` : `The page offers no action "${action}".`,
    found: (names) => `the actions ${h.quoted(names)}`,
    hint: 'actions are named as the header shows them, letter case included.',
  });
});

/**
 * Remove, through the admin's own API and the session of the signed-in account, the records of a resource that are
 * named exactly so (by the field its records are named by): the clean-up of a scenario that makes records, before
 * it starts and after a run that stopped half way. Nothing happens when there is none.
 *
 * Example #1: Given there is no "Books" record "Webship Test Book"
 * Example #2: Given there is no "Authors" record "Webship Test Author"
 * Example #3: And there is no "Categories" record "Webship Test Category"
 * Example #4: Given there is no "Books" record "Webship Test Second Book"
 * Example #5: Then there is no "Books" record "Webship Test Book"
 */
Given(/^there is no "([^"]*)" record "([^"]*)"$/, async function (name, title) {
  const resource = await h.resourceNamed(this, name);
  const query = `filters.${encodeURIComponent(resource.titleProperty)}=${encodeURIComponent(title)}&perPage=500`;
  const list = await h.api(this, 'GET', `/resources/${encodeURIComponent(resource.id)}/actions/list?${query}`);
  const records = ((list.data && list.data.records) || []).filter((r) => h.clean(r.title) === h.clean(title));
  for (const record of records) {
    await h.api(this, 'POST', `/resources/${encodeURIComponent(resource.id)}/records/${encodeURIComponent(record.id)}/delete`);
  }
});
