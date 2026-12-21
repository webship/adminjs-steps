// The test app of the pack: a small library admin made with the admin panel and its Express plugin.
//
// Three resources (Books, Authors, Categories) in the pack's own JSON store (store/json-store.mjs), the Publish and
// Unpublish actions of a book, a dashboard of our own (components/dashboard.jsx), and the sign-in of the Express
// plugin's authenticated router against the accounts of DATA/accounts.json (bin/accounts.mjs writes them).
//
// Settings (environment variables):
//   PORT            the port                                   (default 3000)
//   DATA            the data folder (db.json, accounts.json)    (default ./data)
//   SESSION_SECRET  the secret of the session cookie            (default a file DATA/.session-secret made once)
//   NODE_ENV        production: the components are bundled once at the start
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import session from 'express-session';
import AdminJS, { ComponentLoader } from 'adminjs';
import AdminJSExpress from '@adminjs/express';
import { Store, Collection, JsonDatabase, JsonResource } from './store/json-store.mjs';
import { verify, readAccounts } from './bin/account-file.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const DATA = path.resolve(process.env.DATA || path.join(here, 'data'));
const store = new Store(DATA, path.join(here, 'seed.json'));

AdminJS.registerAdapter({ Database: JsonDatabase, Resource: JsonResource });

const statusValues = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
];

const categories = new Collection(store, 'categories', [
  { path: 'id', type: 'number', isId: true },
  { path: 'name', label: 'Name', required: true, unique: true },
  { path: 'description', label: 'Description' },
]);
const authors = new Collection(store, 'authors', [
  { path: 'id', type: 'number', isId: true },
  { path: 'name', label: 'Name', required: true, unique: true },
  { path: 'email', label: 'Email', required: true },
  { path: 'bio', label: 'Bio' },
]);
const books = new Collection(store, 'books', [
  { path: 'id', type: 'number', isId: true },
  { path: 'title', label: 'Title', required: true, unique: true },
  { path: 'authorId', label: 'Author', type: 'reference', reference: 'authors', required: true },
  { path: 'categoryId', label: 'Category', type: 'reference', reference: 'categories' },
  { path: 'status', label: 'Status', values: statusValues, required: true },
  { path: 'pages', label: 'Pages', type: 'number', min: 1 },
  { path: 'summary', label: 'Summary' },
]);

const isAdministrator = ({ currentAdmin }) => !!currentAdmin && currentAdmin.role === 'administrator';
// The editor changes records, but may not delete one or publish a book.
const administratorOnly = { isAccessible: isAdministrator };

/** A record action that sets the status of a book, with a confirmation first and a notice after. */
function statusAction(status, { icon, guard, from, notice }) {
  return {
    actionType: 'record',
    icon,
    component: false,
    guard,
    isAccessible: isAdministrator,
    isVisible: ({ record }) => !!record && record.param('status') === from,
    handler: async (request, response, context) => {
      const { record, resource, h, currentAdmin } = context;
      // The button of an action without a component of its own calls it with GET, once the guard is confirmed.
      await resource.update(record.id(), { status });
      const changed = await resource.findOne(record.id());
      return {
        record: changed.toJSON(currentAdmin),
        redirectUrl: h.recordActionUrl({ resourceId: resource.id(), recordId: record.id(), actionName: 'show' }),
        notice: { message: notice, type: 'success' },
      };
    },
  };
}

const componentLoader = new ComponentLoader();
const Components = {
  Dashboard: componentLoader.add('Dashboard', path.join(here, 'components', 'dashboard.jsx')),
};

const admin = new AdminJS({
  rootPath: '/admin',
  loginPath: '/admin/login',
  logoutPath: '/admin/logout',
  componentLoader,
  branding: {
    companyName: 'Webship test library',
    logo: false,
    withMadeWithLove: false,
  },
  locale: {
    language: 'en',
    translations: {
      en: {
        components: {
          Login: {
            welcomeHeader: 'Webship test library',
            welcomeMessage: 'The test app of the Webship step pack for admin panels. Sign in with an account of the build.',
          },
        },
        labels: { books: 'Books', authors: 'Authors', categories: 'Categories', Library: 'Library' },
        actions: { publish: 'Publish', unpublish: 'Unpublish' },
        resources: {
          books: { properties: { authorId: 'Author', categoryId: 'Category' } },
        },
      },
    },
  },
  dashboard: {
    component: Components.Dashboard,
    handler: async () => {
      const rows = store.rows('books');
      return {
        books: rows.length,
        published: rows.filter((b) => b.status === 'published').length,
        drafts: rows.filter((b) => b.status === 'draft').length,
        authors: store.rows('authors').length,
        categories: store.rows('categories').length,
      };
    },
  },
  resources: [
    {
      resource: books,
      options: {
        navigation: { name: 'Library', icon: 'Book' },
        sort: { sortBy: 'id', direction: 'asc' },
        listProperties: ['id', 'title', 'authorId', 'categoryId', 'status', 'pages'],
        filterProperties: ['title', 'authorId', 'categoryId', 'status', 'pages'],
        showProperties: ['id', 'title', 'authorId', 'categoryId', 'status', 'pages', 'summary'],
        editProperties: ['title', 'authorId', 'categoryId', 'status', 'pages', 'summary'],
        properties: {
          title: { isTitle: true },
          summary: { type: 'textarea' },
          status: { availableValues: statusValues },
        },
        actions: {
          delete: administratorOnly,
          bulkDelete: administratorOnly,
          publish: statusAction('published', {
            icon: 'Send', from: 'draft', notice: 'The book was published.',
            guard: 'Publish this book? Readers will see it at once.',
          }),
          unpublish: statusAction('draft', {
            icon: 'EyeOff', from: 'published', notice: 'The book is a draft again.',
            guard: 'Take this book back to draft?',
          }),
        },
      },
    },
    {
      resource: authors,
      options: {
        navigation: { name: 'Library', icon: 'Book' },
        sort: { sortBy: 'id', direction: 'asc' },
        listProperties: ['id', 'name', 'email'],
        filterProperties: ['name', 'email'],
        properties: { name: { isTitle: true }, bio: { type: 'textarea' } },
        actions: { delete: administratorOnly, bulkDelete: administratorOnly },
      },
    },
    {
      resource: categories,
      options: {
        navigation: { name: 'Library', icon: 'Book' },
        sort: { sortBy: 'id', direction: 'asc' },
        listProperties: ['id', 'name', 'description'],
        filterProperties: ['name'],
        properties: { name: { isTitle: true }, description: { type: 'textarea' } },
        actions: { delete: administratorOnly, bulkDelete: administratorOnly },
      },
    },
  ],
});

function sessionSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const file = path.join(DATA, '.session-secret');
  if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
  return fs.readFileSync(file, 'utf8').trim();
}

const secret = sessionSecret();
const router = AdminJSExpress.buildAuthenticatedRouter(admin, {
  // The accounts are read at each sign-in, so a change of bin/accounts.mjs needs no restart.
  authenticate: async (email, password) => {
    const account = readAccounts(DATA).find((a) => a.email.toLowerCase() === String(email || '').trim().toLowerCase());
    if (!account || !verify(password, account.hash)) return null;
    return { email: account.email, title: account.fullName, role: account.role };
  },
  cookieName: 'webship-admin',
  cookiePassword: secret,
}, null, {
  resave: false,
  saveUninitialized: false,
  secret,
  name: 'webship-admin',
  cookie: { httpOnly: true, sameSite: 'lax' },
});

// The Express plugin's router bundles the components of the admin (admin.initialize()) when it is built.
const app = express();
app.set('trust proxy', 1);
// The home page: a link to the admin, so a project's first check of its home page (the webship-js scaffold's) passes.
app.get('/', (req, res) => res.type('html').send(`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Webship test library</title></head>
<body><main><h1>Webship test library</h1><p><a href="${admin.options.rootPath}">Open the admin</a></p></main></body></html>`));
app.get('/favicon.ico', (req, res) => res.status(204).end());
app.get('/health', (req, res) => res.json({ status: 'ok' }));
// The admin's pages link a web font from a hosted font service; the test app calls no outside service, and a page that
// waits for one is slow or stuck on a machine with a poor network. The pages fall back to the system fonts.
const HOSTED_FONT = /\s*<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/[^"]*" type="text\/css">/g;
app.use(admin.options.rootPath, (req, res, next) => {
  const send = res.send.bind(res);
  res.send = (body) => send(typeof body === 'string' ? body.replace(HOSTED_FONT, '') : body);
  next();
});
app.use(admin.options.rootPath, router);
app.listen(PORT, () => {
  console.log(`The admin listens on port ${PORT} at ${admin.options.rootPath} (data in ${DATA}).`);
});
