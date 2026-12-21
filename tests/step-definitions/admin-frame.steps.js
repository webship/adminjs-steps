/**
 * @file The frame of the admin: the dashboard, the sidebar, a resource's list by its name, the notices the admin
 * shows after an action, and the confirmation it asks before one.
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./admin-helpers');

/**
 * Open the dashboard (the home page of the admin) and wait until it has drawn what it holds.
 *
 * Example #1: When I open the dashboard
 * Example #2: Given I open the dashboard
 * Example #3: And we open the dashboard
 * Example #4: When open the dashboard
 * Example #5: Then I open the dashboard
 */
When(/^(?:I |we )*open the dashboard$/, async function () {
  await h.openPage(this, '');
  await h.shown(this, h.accountBox(this), {
    message: 'The dashboard did not open: no session is open.',
    hint: 'sign in first: Given I am logged in as "administrator"',
  }, 'page');
  await this.smartSettle();
});

/**
 * A card of the dashboard (a part of it under a heading) shows a text, or does not. The dashboard is the app's own:
 * the step reads the box around the heading, whatever the dashboard draws in it.
 *
 * Example #1: Then the "Books" card should show "12"
 * Example #2: Then the "Draft books" card should show "3"
 * Example #3: And the "Authors" card should not show "0"
 * Example #4: Then "Categories" card should show "3"
 * Example #5: Then the "Published books" card should show "Open published books"
 */
Then(/^(?:the )*"([^"]*)" card should( not)* show "([^"]*)"$/, async function (heading, not, text) {
  const page = this.page;
  const app = page.locator(h.sel(this, 'admin dashboard'));
  const title = app.getByRole('heading', { name: h.wholeText(heading) });
  await h.shown(this, title, {
    message: `The page shows no card "${heading}".`,
    found: async () => `the headings ${h.quoted(await h.visibleTexts(app.getByRole('heading')))}`,
    hint: 'open the dashboard first: When I open the dashboard, and name a card by its heading.',
  }, 'page');
  // The card is the nearest box around the heading that holds more than the heading's own text.
  const card = title.first().locator('xpath=ancestor::*[count(.//text()[normalize-space()]) > 1][1]');
  const withText = card.filter({ hasText: text });
  try {
    await withText.waitFor({ state: not ? 'detached' : 'attached', timeout: h.waitBudget(this, 'step') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    throw h.failure(page, `The "${heading}" card ${not ? 'shows' : 'does not show'} "${text}".`, {
      found: `it shows "${h.excerpt(h.clean(await card.innerText()), 200)}"`,
      hint: 'the card is read as it is drawn, white space collapsed; numbers as the card writes them.',
    });
  }
});

/**
 * Open a resource's list by the name the menu shows it with ("Books"). The admin's own pages list its resources; the
 * step goes to the list's address and waits for its rows.
 *
 * Example #1: Given I open the "Books" list
 * Example #2: When I open the "Authors" list
 * Example #3: And we open the "Categories" list
 * Example #4: When open the "Books" list
 * Example #5: Given I open the "Authors" list
 */
When(/^(?:I |we )*open the "([^"]*)" list$/, async function (name) {
  const resource = await h.resourceNamed(this, name);
  await h.gotoUrl(this.page, h.resolveUrl(this.parameters.launchUrl, resource.href));
  await h.listReady(this);
});

/**
 * Open a page from the sidebar, the way a person does: show the sidebar when the window is too narrow for it, open
 * the group the link is in, then follow the link.
 *
 * Example #1: When I open "Books" from the sidebar
 * Example #2: When I open "Authors" from the sidebar
 * Example #3: And we open "Categories" from the sidebar
 * Example #4: When open "Books" from the sidebar
 * Example #5: Given I open "Authors" from the sidebar
 */
When(/^(?:I |we )*open "([^"]*)" from the sidebar$/, async function (name) {
  const page = this.page;
  const sidebar = page.locator(h.sel(this, 'admin sidebar'));
  await h.shown(this, sidebar, { message: 'The page has no sidebar.', hint: 'sign in first: Given I am logged in as "administrator"' }, 'page');
  // A narrow window keeps the sidebar out of view until its button in the top bar shows it.
  const inView = () => sidebar.first().evaluate((s) => s.getBoundingClientRect().right > 0);
  if (!(await inView())) {
    await h.clickLocator(page, page.locator(h.sel(this, 'admin sidebar toggle')), 'the menu button of the top bar', { world: this });
    await h.eventually(this, inView, Boolean, {
      message: 'The sidebar did not come into view after its menu button.',
      hint: 'widen the window, or set "admin sidebar toggle" in worldParameters.selectors.css.',
    });
  }
  const link = sidebar.getByRole('link', { name: h.wholeText(name) });
  if (!(await h.ifShown(link, this, () => true))) {
    // The link is in a group the sidebar keeps closed: open the group that holds it.
    const groups = sidebar.locator('li > a:not([href])');
    const names = await h.visibleTexts(groups);
    for (const group of names) {
      await h.clickLocator(page, groups.filter({ hasText: h.wholeText(group) }), group, { world: this });
      if (await h.ifShown(link, this, () => true)) break;
    }
  }
  await h.shown(this, link, {
    message: `The sidebar has no link "${name}".`,
    found: async () => `the links ${h.quoted(await h.visibleTexts(sidebar.locator('a')))}`,
    hint: 'name a link as the sidebar shows it, letter case included.',
  });
  await h.clickLocator(page, link, name, { world: this });
  await this.smartSettle();
});

/**
 * The admin shows a notice: its text (a part of it, letter case included), and its kind when the step names one
 * (success, error, info). "not" holds when no notice with that text shows.
 *
 * Example #1: Then I should see the notice "Successfully created a new record"
 * Example #2: Then I should see the success notice "The book was published."
 * Example #3: And we should see the error notice "There are validation errors"
 * Example #4: Then I should not see the notice "Successfully deleted given record"
 * Example #5: Then should see the success notice "Successfully updated given record"
 */
Then(/^(?:I |we )*should( not)* see the (?:(success|error|info) )?notice "([^"]*)"$/, async function (not, kind, text) {
  const page = this.page;
  const notice = page.locator(h.sel(this, 'admin notice')).filter({ hasText: text });
  try {
    await notice.first().waitFor({ state: not ? 'detached' : 'visible', timeout: h.waitBudget(this, 'step') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    const shownNow = await h.notices(this);
    throw h.failure(page, not ? `The notice "${text}" shows.` : `No notice "${text}" shows.`, {
      found: shownNow.length ? `the notices ${shownNow.map((n) => `${n.kind} "${n.text}"`).join(', ')}` : 'no notice',
      hint: not ? 'close it first: When I close the notice "…"' : 'a notice shows after an action: save, delete or run an action first; use its text as it reads.',
    });
  }
  if (!not && kind) {
    const found = (await h.notices(this)).find((n) => n.text.includes(text));
    if (found && found.kind !== kind) {
      throw h.failure(page, `The notice "${text}" is a ${found.kind} notice, not a ${kind} notice.`, {
        hint: `say: Then I should see the ${found.kind} notice "${text}"`,
      });
    }
  }
});

/**
 * Close a notice with its close button, then wait until it has gone.
 *
 * Example #1: When I close the notice "Successfully created a new record"
 * Example #2: And we close the notice "The book was published."
 * Example #3: When close the notice "There are validation errors"
 * Example #4: When I close the notice "Successfully updated"
 * Example #5: Then I close the notice "Successfully deleted given record"
 */
When(/^(?:I |we )*close the notice "([^"]*)"$/, async function (text) {
  const page = this.page;
  const notice = page.locator(h.sel(this, 'admin notice')).filter({ hasText: text });
  await h.shown(this, notice, {
    message: `No notice "${text}" shows to close.`,
    found: async () => `the notices ${h.quoted((await h.notices(this)).map((n) => n.text))}`,
    hint: 'use the text of the notice as it reads, letter case included.',
  }, 'step');
  await h.clickLocator(page, notice.first().getByRole('button'), `the close button of the notice "${text}"`, { world: this });
  try {
    await notice.first().waitFor({ state: 'detached', timeout: h.waitBudget(this, 'step') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    throw h.failure(page, `The notice "${text}" did not close.`, { hint: 'check that the notice has a close button.' });
  }
});

/**
 * The admin asks to confirm an action with a question (a part of it, letter case included).
 *
 * Example #1: Then the admin should ask "Do you really want to remove this item?"
 * Example #2: Then the admin should ask "Publish this book?"
 * Example #3: And the admin should ask "Take this book back to draft?"
 * Example #4: Then admin should ask "Readers will see it at once."
 * Example #5: Then the admin should ask "remove this item"
 */
Then(/^(?:the )*admin should ask "([^"]*)"$/, async function (question) {
  const box = h.confirmation(this);
  await h.shown(this, box, {
    message: 'The admin asks nothing: no confirmation shows.',
    hint: 'run an action that asks first: When I run the "Delete" action',
  }, 'step');
  const text = h.clean(await box.first().innerText());
  if (!text.includes(question)) {
    throw h.failure(this.page, `The confirmation does not ask "${question}".`, {
      found: `it asks "${h.excerpt(text, 200)}"`,
      hint: 'use the question as the confirmation shows it, letter case included.',
    });
  }
});

/**
 * Answer the confirmation the admin asks before an action: confirm it (the action runs) or cancel it (nothing
 * changes). The step waits until the confirmation has gone.
 *
 * Example #1: When I confirm the action
 * Example #2: When I cancel the action
 * Example #3: And we confirm the action
 * Example #4: When confirm the action
 * Example #5: Then I cancel the action
 */
When(/^(?:I |we )*(confirm|cancel) the action$/, async function (answer) {
  const page = this.page;
  const box = h.confirmation(this);
  await h.shown(this, box, {
    message: `There is nothing to ${answer}: no confirmation shows.`,
    hint: 'run an action that asks first: When I run the "Delete" action',
  }, 'step');
  const label = answer === 'confirm' ? 'Confirm' : 'Cancel';
  await h.clickLocator(page, box.first().getByRole('button', { name: label, exact: true }), label, { world: this });
  try {
    await box.first().waitFor({ state: 'detached', timeout: h.waitBudget(this, 'step') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    throw h.failure(page, `The confirmation did not close after "${label}".`, { hint: 'check the confirmation offers Cancel and Confirm.' });
  }
  await this.smartSettle();
});
