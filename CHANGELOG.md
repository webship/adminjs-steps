# Changelog

## 2.0.1 (2026-12-21)

- The test app no longer loads a web font from a hosted service: the admin's pages fall back to the system fonts,
  and a page never waits for an outside server (#5).
- The DDEV build starts the test app only once all its packages are installed (#3).

## 2.0.0 (2026-12-21)

- First release: step definitions for admin panels made with AdminJS 7.x: the sign-in of the authenticated router and
  its refusal, the account menu, the dashboard and its cards, the sidebar, resource lists (search, filters, sort,
  pages, rows read by column header, the row's menu of actions), the new and edit forms (text fields, reference and
  value pickers chosen as a person chooses, the errors under the fields), the record page and its actions, custom
  actions with their question, bulk delete, and the notices. Proven on AdminJS 7.8.17 with the test app of `site/`, on
  Node.js 24 and 26, with webship-js 2.0.22.
