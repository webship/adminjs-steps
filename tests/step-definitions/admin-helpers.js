/**
 * @file The helpers of the admin panel steps: no step is defined here.
 *
 * Every wait takes its length from webship-js's waitBudget (worldParameters.timeouts, or the WEBSHIP_WAIT_* variables);
 * every fill, press and pick goes through webship-js's own helpers (fillLocator, clickLocator, chooseOption,
 * typeLocator); every failure goes through failure(), so it says what was looked for, what is there, the page and the
 * next step to try.
 *
 * The admin puts hooks of its own in every page: `data-css="<resource>-..."` on the parts of a page and
 * `data-testid="property-<where>-<field>"` on each field. The steps find what a person reads (a label, a heading, the
 * text of a button) and use those hooks only to know which part of the page they are in. The hooks are named
 * selectors (tests/selectors/admin.json), so a project whose admin draws them differently sets its own.
 */
const path = require('path');
const fs = require('fs');
const {
  waitBudget, eventually, clickLocator, typeLocator, chooseOption, readRows, fillLocator, oneVisible, failure,
  isTimeout, excerpt, gotoUrl, resolveUrl, pageTextLocator, ifShown, resolveUser, sendRequest, setChecked,
} = require('webship-js/tests/step-definitions/webship');

/** The selector preset of this pack: names a project may set to its own selectors in worldParameters.selectors.css. */
const PRESET_FILE = path.join(__dirname, '..', 'selectors', 'admin.json');
const PRESET = JSON.parse(fs.readFileSync(PRESET_FILE, 'utf8'));

/**
 * Adds the preset's names the project has not set itself (the project's own selectors win).
 *
 * @param {object} world - The cucumber World.
 */
function mergeSelectorPreset(world) {
  world.__selectorsCss = world.__selectorsCss || {};
  world.__selectorsXpath = world.__selectorsXpath || {};
  for (const [name, selector] of Object.entries(PRESET.css)) {
    if (!(name in world.__selectorsCss) && !(name in world.__selectorsXpath)) world.__selectorsCss[name] = selector;
  }
}

/**
 * A named selector of the registry, or the preset's.
 *
 * @param {object} world - The cucumber World.
 * @param {string} name - A name of tests/selectors/admin.json, such as "admin notice".
 * @returns {string}
 */
function sel(world, name) {
  const css = world && world.__selectorsCss && world.__selectorsCss[name];
  return (typeof css === 'string' && css.trim()) ? css : PRESET.css[name];
}

/** The settings of this pack (worldParameters.admin). */
function settings(world) {
  return (world.parameters && world.parameters.admin) || {};
}

/** The path the admin is mounted at, without a trailing slash ("/admin"). */
function rootPath(world) {
  const root = settings(world).rootPath !== undefined ? settings(world).rootPath : '/admin';
  return String(root).replace(/\/+$/, '');
}

/**
 * The address of a page of the admin: launchUrl, the admin's root path, then the page's own path.
 *
 * @param {object} world - The cucumber World.
 * @param {string} page - A path such as "/login" or "/resources/books".
 * @returns {string}
 */
function adminUrl(world, page) {
  return resolveUrl(world.parameters.launchUrl, `${rootPath(world)}${page}`);
}

/**
 * Opens a page of the admin and lets it settle.
 *
 * @param {object} world - The cucumber World.
 * @param {string} page - A path such as "/login".
 */
async function openPage(world, page) {
  await gotoUrl(world.page, adminUrl(world, page));
  await world.smartSettle();
}

/** A regular expression that matches a whole text, white space collapsed. */
function wholeText(text) {
  const words = String(text).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`^\\s*${words}\\s*$`);
}

/** A regular expression that matches a whole label, white space collapsed, with or without the "*" of a required field. */
function wholeLabel(text) {
  const words = String(text).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`^\\s*\\*?\\s*${words}\\s*\\*?\\s*$`);
}

/** Collapses white space. */
function clean(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

/** Quotes a list of texts for a message: "a", "b", "c". */
function quoted(list) {
  return list.length ? list.map((t) => `"${t}"`).join(', ') : 'none';
}

/** The texts of the visible matches of a locator, white space collapsed. */
async function visibleTexts(locator) {
  const texts = await locator.evaluateAll((els) => els
    .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden')
    .map((e) => (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean));
  return [...new Set(texts)];
}

/**
 * Waits for a locator to show, or fails with a message of the step's own.
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator} locator - What must show.
 * @param {object} miss - { message, found (a function returning the text), hint }.
 * @param {string} [kind] - The wait length: 'lookup' (default), 'step' or 'page'.
 */
async function shown(world, locator, miss, kind = 'lookup') {
  try {
    await locator.first().waitFor({ state: 'visible', timeout: waitBudget(world, kind) });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(world.page, miss.message, {
      found: miss.found ? await miss.found() : undefined,
      hint: miss.hint,
    });
  }
}

/**
 * Puts the pointer over an element, as a person does to open a menu that opens on hover, through Playwright's
 * actionability checks and within the lookup wait; fails with a message of the step's own.
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator} locator - What to point at (its one visible match).
 * @param {object} miss - { message, hint }.
 */
async function pointAt(world, locator, miss) {
  try {
    await (await oneVisible(locator)).first().hover({ timeout: waitBudget(world, 'lookup') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(world.page, miss.message, { hint: miss.hint });
  }
}

// ---------------------------------------------------------------------------
// The session
// ---------------------------------------------------------------------------

/** The account box at the top of every page of an open session (it shows the email of the account). */
function accountBox(world) {
  return world.page.locator(sel(world, 'admin account'));
}

/**
 * Who is signed in, from the account box at the top of the page: its email, or null when the page shows the sign-in
 * form (or nothing of the admin) once the page has drawn either.
 *
 * @param {object} world - The cucumber World.
 * @returns {Promise<string|null>}
 */
async function signedInAs(world) {
  const box = accountBox(world);
  const form = world.page.locator(sel(world, 'admin login form'));
  try {
    await box.or(form).first().waitFor({ state: 'visible', timeout: waitBudget(world, 'page') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    return null;
  }
  if (!(await box.count())) return null;
  return clean(await box.first().innerText()).split(' ')[0];
}

// ---------------------------------------------------------------------------
// Resources and pages
// ---------------------------------------------------------------------------

/**
 * The resources of the admin, as the page itself lists them for its menu: id, the name a person reads, the address
 * of its list and the field its records are named by.
 *
 * @param {object} world - The cucumber World.
 * @returns {Promise<Array<{id: string, name: string, href: string, titleProperty: string}>>}
 */
async function resources(world) {
  const list = await world.page.evaluate(() => {
    const state = window.REDUX_STATE || {};
    // The menu shows a resource by its label in the admin's language, when the app gives one.
    const locale = state.locale || {};
    const labels = ((locale.translations || {})[locale.language] || {}).labels || {};
    return (state.resources || []).map((r) => ({
      id: r.id, name: labels[r.name] || labels[r.id] || r.name, href: r.href, titleProperty: r.titleProperty && r.titleProperty.name,
    }));
  });
  return list;
}

/**
 * A resource by the name a person reads in the menu ("Books"), or by its id.
 *
 * @param {object} world - The cucumber World.
 * @param {string} name - The name or the id.
 * @returns {Promise<{id: string, name: string, href: string, titleProperty: string}>}
 */
async function resourceNamed(world, name) {
  let list = await resources(world);
  if (!list.length) {
    // The sign-in page carries no resources: the admin's own pages do.
    await openPage(world, '');
    list = await resources(world);
  }
  const found = list.find((r) => r.name === name) || list.find((r) => r.id === name);
  if (!found) {
    throw failure(world.page, `The admin has no resource "${name}".`, {
      found: list.length ? `the resources ${quoted(list.map((r) => r.name))}` : 'no resources: nobody is signed in',
      hint: list.length ? 'name a resource as the menu shows it, letter case included.' : 'sign in first: Given I am logged in as "administrator"',
    });
  }
  return found;
}

/**
 * The resource of the page the browser is on (its address names it: <root>/resources/<id>/...).
 *
 * @param {object} world - The cucumber World.
 * @returns {Promise<{id: string, name: string, href: string, titleProperty: string}>}
 */
async function currentResource(world) {
  const match = /\/resources\/([^/?#]+)/.exec(new URL(world.page.url()).pathname);
  if (!match) {
    throw failure(world.page, 'The page is not a page of a resource (a list, a record or a form).', {
      hint: 'open a list first: Given I open the "Books" list',
    });
  }
  return resourceNamed(world, decodeURIComponent(match[1]));
}

// ---------------------------------------------------------------------------
// Lists
// ---------------------------------------------------------------------------

/** The table of the list on the page. */
function table(world) {
  return world.page.locator(sel(world, 'admin table')).first();
}

/**
 * Waits for the list of the page: its table with rows, or the page saying it has no records.
 *
 * @param {object} world - The cucumber World.
 */
async function listReady(world) {
  const rows = world.page.locator(sel(world, 'admin table row'));
  const none = pageTextLocator(world.page, 'No records');
  await world.smartSettle();
  await shown(world, rows.or(none), {
    message: 'The page shows no list of records.',
    found: async () => `the headings ${quoted(await visibleTexts(world.page.getByRole('heading')))}`,
    hint: 'open a list first: Given I open the "Books" list',
  }, 'page');
}

/**
 * The rows of the list as a person reads them: one object per row, keyed by the column headers.
 *
 * The list draws its header row with plain cells in the table's head (no header cells), so webship-js's readRows reads
 * it as a row and keys the cells by their number: the header's texts name them here, and the head's row is left out
 * (webship/webship-js#789).
 *
 * @param {object} world - The cucumber World.
 * @returns {Promise<Array<{cells: object, values: string[], text: string}>>}
 */
async function listRows(world) {
  if (!(await world.page.locator(sel(world, 'admin table row')).count())) return [];
  const headers = await table(world).locator('thead tr').first().locator('td, th')
    .evaluateAll((cells) => cells.map((c) => (c.textContent || '').replace(/\s+/g, ' ').trim()));
  const rows = await readRows(table(world), { by: 'header' });
  const head = clean(headers.join(' '));
  return rows
    .filter((r) => clean(r.text) !== head)
    .map((r) => {
      const cells = {};
      headers.forEach((name, i) => { if (name) cells[name] = clean(r.values[i]); });
      return { cells, values: r.values, text: r.text };
    });
}

/**
 * The row of the list whose record is named so (the field the resource names its records by), or whose cells hold
 * that text whole.
 *
 * @param {object} world - The cucumber World.
 * @param {string} name - The name of the record, such as a book's title.
 * @returns {Promise<import('playwright').Locator>}
 */
async function rowNamed(world, name) {
  await listReady(world);
  const rows = world.page.locator(sel(world, 'admin table row'))
    .filter({ has: world.page.locator('td').filter({ hasText: wholeText(name) }) });
  await shown(world, rows, {
    message: `The list has no row "${name}".`,
    found: async () => `the rows ${quoted((await listRows(world)).map((r) => r.text)).slice(0, 600)}`,
    hint: 'name a row by a cell of it, whole, as the list shows it; a filter may hide it: When I reset the filters',
  });
  return oneVisible(rows);
}

/** The number of records the list counts (the number beside its heading). */
async function listCount(world) {
  const count = world.page.locator(sel(world, 'admin list count')).first();
  await shown(world, count, { message: 'The list shows no count of its records.', hint: 'open a list first: Given I open the "Books" list' });
  return Number(clean(await count.innerText()));
}

/** The column the list is sorted by and its direction, from the header with the sort mark. */
async function sortState(world) {
  return table(world).locator('thead a').evaluateAll((links) => {
    const marked = links.find((a) => a.querySelector('span svg, svg'));
    if (!marked) return null;
    const href = marked.getAttribute('href') || '';
    // The header's link turns the order: a link that asks for "desc" belongs to a list in ascending order.
    const next = /[?&]direction=desc/.test(href) ? 'desc' : 'asc';
    return { column: (marked.innerText || marked.textContent || '').replace(/\s+/g, ' ').trim(), direction: next === 'desc' ? 'ascending' : 'descending' };
  });
}

// ---------------------------------------------------------------------------
// Fields of the forms
// ---------------------------------------------------------------------------

/**
 * A field of the form on the page, the way a person finds it: by its label (with or without the "*" of a required
 * field). Its kind tells how to fill it: "choice" (a list to pick from: a reference to another record, a list of
 * values), "textarea", "checkbox" or "input".
 *
 * @param {object} world - The cucumber World.
 * @param {string} label - The label of the field.
 * @param {string} where - 'edit' (the form of a record) or 'filter' (the filters of a list).
 * @returns {Promise<{kind: string, section: import('playwright').Locator, input: import('playwright').Locator}>}
 */
async function findField(world, label, where = 'edit') {
  const page = world.page;
  const sections = page.locator(sel(world, where === 'filter' ? 'admin filter field' : 'admin edit field'));
  const matching = sections.filter({ has: page.locator('label').filter({ hasText: wholeLabel(label) }) });
  await shown(world, matching, {
    message: `There is no field "${label}"${where === 'filter' ? ' among the filters' : ' in the form'}.`,
    found: async () => `the fields ${quoted((await visibleTexts(sections.locator('label'))).map((l) => l.replace(/^\*\s*/, '')))}`,
    hint: where === 'filter'
      ? 'name a filter by its label, as the filters show it; the list offers only the filters its resource sets.'
      : 'name a field by its label, as the form shows it, letter case included.',
  });
  const section = await oneVisible(matching);
  const kind = await section.evaluate((s) => {
    if (s.querySelector('input[role="combobox"]')) return 'choice';
    if (s.querySelector('textarea')) return 'textarea';
    if (s.querySelector('input[type="checkbox"]')) return 'checkbox';
    return 'input';
  });
  const inputs = { choice: 'input[role="combobox"]', textarea: 'textarea', checkbox: 'input[type="checkbox"]', input: 'input' };
  return { kind, section, input: section.locator(inputs[kind]).first() };
}

/**
 * What a field holds as a person reads it: the text of a box, or the chosen option of a list.
 *
 * @param {{kind: string, section: import('playwright').Locator, input: import('playwright').Locator}} field
 * @returns {Promise<string>}
 */
async function fieldValue(field) {
  if (field.kind === 'choice') {
    return field.section.evaluate((s) => {
      const box = s.querySelector('input[role="combobox"]');
      const control = box && box.closest('div[class*="control"]') ? box.closest('div[class*="control"]') : (box ? box.parentElement.parentElement : s);
      const chosen = control.querySelector('div[class*="singleValue"], div[class*="multiValue"]');
      return chosen ? (chosen.innerText || chosen.textContent || '').replace(/\s+/g, ' ').trim() : '';
    });
  }
  if (field.kind === 'checkbox') return (await field.input.isChecked()) ? 'checked' : 'unchecked';
  return field.input.inputValue();
}

/**
 * Enters a value into a field: fillLocator for a text box, chooseOption for a list (the value is typed to narrow the
 * list, then its option is picked).
 *
 * @param {object} world - The cucumber World.
 * @param {string} label - The field.
 * @param {string} value - The text, or the option.
 * @param {string} where - 'edit' or 'filter'.
 */
async function enterValue(world, label, value, where = 'edit') {
  const field = await findField(world, label, where);
  if (field.kind === 'choice') {
    await chooseOption(world.page, field.input, value, {
      world, name: label, hint: `use the text of an option as the list of "${label}" shows it, letter case included.`,
    });
  } else if (field.kind === 'checkbox') {
    await setChecked(field.input, /^(yes|true|checked|on)$/i.test(value), { timeout: waitBudget(world, 'lookup') });
  } else {
    await fillLocator(world.page, field.input, value, label);
  }
}

/** The error the form shows under a field, or "". */
async function fieldError(field) {
  return field.section.evaluate((s) => {
    const inner = s.firstElementChild;
    const last = inner && inner.lastElementChild;
    if (!last || last.tagName !== 'DIV' || last.querySelector('input, textarea')) return '';
    return (last.innerText || last.textContent || '').replace(/\s+/g, ' ').trim();
  });
}

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------

/**
 * A field of the record page (Show), by its label: its section, and the value a person reads beside the label.
 *
 * @param {object} world - The cucumber World.
 * @param {string} label - The label.
 * @returns {Promise<{section: import('playwright').Locator, value: string}>}
 */
async function shownField(world, label) {
  const page = world.page;
  const sections = page.locator(sel(world, 'admin show field'));
  const matching = sections.filter({ has: page.locator('label').filter({ hasText: wholeLabel(label) }) });
  await shown(world, matching, {
    message: `The record page shows no field "${label}".`,
    found: async () => `the fields ${quoted(await visibleTexts(sections.locator('label')))}`,
    hint: 'open a record first: When I open the row "…", and name a field by its label.',
  });
  const section = await oneVisible(matching);
  const value = await section.evaluate((s) => {
    const label = s.querySelector('label');
    const all = (s.innerText || s.textContent || '').replace(/\s+/g, ' ').trim();
    const name = label ? (label.innerText || label.textContent || '').replace(/\s+/g, ' ').trim() : '';
    return all.startsWith(name) ? all.slice(name.length).trim() : all;
  });
  return { section, value };
}

/**
 * The buttons of the actions a page offers in its header (Edit, Delete, a custom action...).
 *
 * @param {object} world - The cucumber World.
 * @returns {import('playwright').Locator}
 */
function headerActions(world) {
  return world.page.locator(sel(world, 'admin action header')).locator('a[data-testid^="action-"], button[data-testid^="action-"]');
}

// ---------------------------------------------------------------------------
// Notices and confirmations
// ---------------------------------------------------------------------------

/** The kind of a notice from the colour the admin gives its close button: success, error or info. */
const NOTICE_KINDS = { success: 'success', danger: 'error', error: 'error', info: 'info', primary: 'info', warning: 'warning' };

/** The notices the page shows now: [{ text, kind }]. */
async function notices(world) {
  return world.page.locator(sel(world, 'admin notice')).evaluateAll((els) => els
    .filter((e) => e.getClientRects().length > 0)
    .map((e) => ({
      text: (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim(),
      color: (e.querySelector('button[color]') || { getAttribute: () => '' }).getAttribute('color') || '',
    })))
    .then((list) => list.map((n) => ({ text: n.text, kind: NOTICE_KINDS[n.color] || n.color || 'info' })));
}

/** The confirmation the admin asks before an action (its question, its Cancel and Confirm buttons). */
function confirmation(world) {
  return world.page.locator(sel(world, 'admin confirmation'))
    .filter({ has: world.page.getByRole('button', { name: 'Confirm', exact: true }) });
}

// ---------------------------------------------------------------------------
// The admin's own API, for the clean-up steps
// ---------------------------------------------------------------------------

/**
 * Calls the admin's own API with the browser's session (the signed-in account's rights).
 *
 * @param {object} world - The cucumber World.
 * @param {string} method - GET or POST.
 * @param {string} apiPath - A path under <root>/api, such as "/resources/books/actions/list".
 * @returns {Promise<object>} The answer (status, data).
 */
async function api(world, method, apiPath) {
  const answer = await sendRequest(world, { method, url: adminUrl(world, `/api${apiPath}`), session: true });
  // A refusal comes as an error status, as the sign-in page (no session), or as an error notice in the answer.
  const notice = answer.data && typeof answer.data === 'object' && answer.data.notice;
  const refused = answer.status >= 400 || (typeof answer.data === 'string' && /<form[^>]+login/i.test(answer.data))
    || (notice && notice.type === 'error');
  if (refused) {
    throw failure(world.page, `The admin refused ${method} ${rootPath(world)}/api${apiPath} (status ${answer.status}${notice && notice.message ? `, "${notice.message}"` : ''}).`, {
      hint: 'sign in as an account that may do it first: Given I am logged in as "administrator"',
    });
  }
  return answer;
}

module.exports = {
  // webship-js
  waitBudget, eventually, clickLocator, typeLocator, chooseOption, readRows, fillLocator, oneVisible, failure, isTimeout,
  excerpt, gotoUrl, resolveUrl, pageTextLocator, ifShown, resolveUser, setChecked,
  // this pack
  PRESET, mergeSelectorPreset, sel, settings, rootPath, adminUrl, openPage, wholeText, wholeLabel, clean, quoted,
  visibleTexts, shown, pointAt, accountBox, signedInAs, resources, resourceNamed, currentResource, table, listReady, listRows,
  rowNamed, listCount, sortState, findField, fieldValue, enterValue, fieldError, shownField, headerActions, notices,
  confirmation, api,
};
