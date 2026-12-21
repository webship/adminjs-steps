/**
 * @file Signing in and out of the admin, and who is signed in.
 */
const { Before, Given, When, Then } = require('@cucumber/cucumber');
const h = require('./admin-helpers');

// webship-js fills the selector registry in its own Before hook, which is registered first: the preset's names are
// added after it, so the project's own names win.
Before(function () {
  h.mergeSelectorPreset(this);
});

/** The cookies of each account's last session, by handle, so a scenario that only needs a session reuses it. */
const sessions = new Map();

/**
 * Fills the sign-in form and presses its button. The form's fields have no label tied to them: they are found by
 * their placeholders, which is what a person reads in them.
 *
 * @param {object} world - The cucumber World.
 * @param {string} email - The email.
 * @param {string} password - The password.
 */
async function submitSignIn(world, email, password) {
  // A new sign-in starts from no session: the sign-in page sends a signed-in browser to its dashboard.
  await world.context.clearCookies();
  await h.openPage(world, '/login');
  const form = world.page.locator(h.sel(world, 'admin login form'));
  await h.shown(world, form, {
    message: 'There is no sign-in form at the sign-in page of the admin.',
    found: async () => `the headings ${h.quoted(await h.visibleTexts(world.page.getByRole('heading')))}`,
    hint: 'check launchUrl and worldParameters.admin.rootPath in cucumber.js (the path the admin is mounted at).',
  }, 'page');
  await h.fillLocator(world.page, form.getByPlaceholder('Email', { exact: true }), email, 'Email');
  await h.fillLocator(world.page, form.getByPlaceholder('Password', { exact: true }), password, 'Password');
  await h.clickLocator(world.page, form.getByRole('button', { name: 'Login', exact: true }), 'Login', { world });
}

/** The message the sign-in form shows above its fields (a refusal), or "". */
async function refusal(world) {
  const form = world.page.locator(h.sel(world, 'admin login form'));
  if (!(await form.count())) return '';
  return form.first().evaluate((f) => {
    const parts = [];
    for (const part of f.children) {
      if (part.querySelector('input, button') || part.matches('input, button')) break;
      if (/^H[1-6]$/.test(part.tagName)) continue;
      parts.push(part.innerText || part.textContent || '');
    }
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  });
}

/**
 * Signs in as an account of worldParameters.users and proves the session from the account box at the top of the
 * page, which shows the account's email.
 *
 * @param {object} world - The cucumber World.
 * @param {string} handle - The handle of the account.
 */
async function signIn(world, handle) {
  const user = h.resolveUser(world, handle);
  await submitSignIn(world, user.username, user.password);
  const who = await h.signedInAs(world);
  if (!who || who.toLowerCase() !== String(user.username).toLowerCase()) {
    const said = await refusal(world);
    throw h.failure(world.page, `The sign-in as "${handle}" did not open a session.`, {
      found: who ? `the session of "${who}"` : (said ? `the sign-in page says "${said}"` : 'neither the account box nor a message'),
      hint: 'check the email and the password of the account in worldParameters.users, and that the build made it (ACCOUNTS_ONLY=1 .github/scripts/build-ddev-site.sh makes the accounts again).',
    });
  }
  sessions.set(handle, await world.context.cookies());
}

/**
 * Sign in through the sign-in form as an account of worldParameters.users, by its handle, and prove the session from
 * the account box at the top of the page (it shows the account's email).
 *
 * Example #1: Given I log in as "administrator"
 * Example #2: When I log in as "editor"
 * Example #3: And we log in as "administrator"
 * Example #4: Given log in as "editor"
 * Example #5: When I log in as "administrator"
 */
When(/^(?:I |we )*log in as "([^"]*)"$/, async function (handle) {
  await signIn(this, handle);
});

/**
 * A session of an account of worldParameters.users: the session the account opened earlier in the run when the admin
 * still knows it, else a new sign-in through the form. Either way the account box proves it.
 *
 * Example #1: Given I am logged in as "administrator"
 * Example #2: Given I am logged in as "editor"
 * Example #3: And we are logged in as "administrator"
 * Example #4: Given am logged in as "editor"
 * Example #5: Given I am logged in as "administrator"
 */
Given(/^(?:I |we )*(?:am|are) logged in as "([^"]*)"$/, async function (handle) {
  const user = h.resolveUser(this, handle);
  const kept = sessions.get(handle);
  if (kept) {
    await this.context.clearCookies();
    await this.context.addCookies(kept);
    await h.openPage(this, '');
    const who = await h.signedInAs(this);
    if (who && who.toLowerCase() === String(user.username).toLowerCase()) return;
  }
  await signIn(this, handle);
});

/**
 * Try to sign in with an email and a password a scenario gives (for the refusals): the step only fills and sends the
 * form; the next step says what the page should show. "a wrong password" sends the email of an account of
 * worldParameters.users with a password that is not its own.
 *
 * Example #1: When I try to log in with the email "administrator@example.com" and the password "wrong-password"
 * Example #2: When I try to log in with the email "nobody@example.com" and the password "Not-the-password-1"
 * Example #3: And we try to log in with the email "editor@example.com" and the password "123"
 * Example #4: When try to log in with the email "editor@example.com" and the password "not-it"
 * Example #5: When I try to log in with the email "someone@example.org" and the password "secret"
 */
When(/^(?:I |we )*try to log in with the email "([^"]*)" and the password "([^"]*)"$/, async function (email, password) {
  await submitSignIn(this, email, password);
});

/**
 * Try to sign in as an account of worldParameters.users with a password that is not its own.
 *
 * Example #1: When I try to log in as "administrator" with a wrong password
 * Example #2: When I try to log in as "editor" with a wrong password
 * Example #3: And we try to log in as "administrator" with a wrong password
 * Example #4: When try to log in as "editor" with a wrong password
 * Example #5: Given I try to log in as "administrator" with a wrong password
 */
When(/^(?:I |we )*try to log in as "([^"]*)" with a wrong password$/, async function (handle) {
  const user = h.resolveUser(this, handle);
  await submitSignIn(this, user.username, `${user.password}-not-it`);
});

/**
 * The sign-in page refused the sign-in with a message ("Wrong email and/or password"), and no session is open.
 *
 * Example #1: Then the login should be refused with "Wrong email and/or password"
 * Example #2: And the login should be refused with "Wrong email and/or password"
 * Example #3: Then login should be refused with "Wrong email"
 * Example #4: Then the login should be refused with "and/or password"
 * Example #5: Then the login should be refused with "Wrong email and/or password"
 */
Then(/^(?:the )*login should be refused with "([^"]*)"$/, async function (message) {
  const who = await h.signedInAs(this);
  if (who) {
    throw h.failure(this.page, `The sign-in was not refused: the session of "${who}" is open.`, {
      hint: 'check the email and the password the scenario gives; a refusal needs a wrong one.',
    });
  }
  const form = this.page.locator(h.sel(this, 'admin login form'));
  try {
    await form.filter({ hasText: message }).first().waitFor({ state: 'visible', timeout: h.waitBudget(this, 'step') });
  } catch (e) {
    if (!h.isTimeout(e)) throw e;
    const said = await refusal(this);
    throw h.failure(this.page, `The sign-in page does not say "${message}".`, {
      found: said ? `it says "${said}"` : 'no message at all',
      hint: 'use the message as the sign-in page shows it, letter case included.',
    });
  }
});

/**
 * Sign out through the account menu at the top of the page ("Log out"), then prove the session ended: the sign-in
 * form shows.
 *
 * Example #1: When I log out
 * Example #2: And we log out
 * Example #3: When log out
 * Example #4: Then I log out
 * Example #5: And I log out
 */
When(/^(?:I |we )*log out$/, async function () {
  const page = this.page;
  const box = h.accountBox(this);
  await h.shown(this, box, {
    message: 'There is no account menu to sign out from: nobody is signed in on this page.',
    hint: 'sign in first: Given I am logged in as "editor"',
  }, 'page');
  // The menu opens when the pointer is over the account box, as for a person.
  await h.pointAt(this, box, {
    message: 'The account menu did not open: the pointer could not rest on the account box.',
    hint: 'check that nothing covers the top bar of the page.',
  });
  await h.clickLocator(page, box.getByText('Log out', { exact: true }), 'Log out', { world: this });
  await h.shown(this, page.locator(h.sel(this, 'admin login form')), {
    message: 'The session did not end: the sign-in form did not show after "Log out".',
    hint: 'check that the account menu offers "Log out".',
  }, 'page');
});

/**
 * Who is signed in, from the account box at the top of the page: any account, or the account of a handle. "not"
 * holds when the page shows the sign-in form.
 *
 * Example #1: Then I should be logged in as "administrator"
 * Example #2: Then I should not be logged in
 * Example #3: And we should be logged in as "editor"
 * Example #4: Then I should be logged in
 * Example #5: Then I should not be logged in as "editor"
 */
Then(/^(?:I |we )*should( not)* be logged in(?: as "([^"]*)")?$/, async function (not, handle) {
  const who = await h.signedInAs(this);
  const wanted = handle ? String(h.resolveUser(this, handle).username).toLowerCase() : null;
  const holds = wanted ? (who || '').toLowerCase() === wanted : !!who;
  if (holds === !!not) {
    throw h.failure(this.page, not
      ? `A session is open${handle ? ` as "${handle}"` : ''}, and it should not be.`
      : `No session is open${handle ? ` as "${handle}"` : ''}.`, {
      found: who ? `the account box shows "${who}"` : 'the sign-in form',
      hint: not ? 'sign out first: When I log out' : `sign in first: Given I am logged in as "${handle || 'administrator'}"`,
    });
  }
});
