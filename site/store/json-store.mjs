// A small data store for the test app, and the database adapter that lets the admin read and write it.
//
// The records live in memory and are written to one JSON file (DATA/db.json) after each change, so a restart keeps
// them and bin/counts.mjs can compare two runs of a suite. It is our own code: the admin's adapters for SQL databases
// need a database server or a native module, and the suite needs neither.
import fs from 'node:fs';
import path from 'node:path';
import { BaseDatabase, BaseResource, BaseProperty, BaseRecord, ValidationError } from 'adminjs';

/** The records of every collection, read from DATA/db.json (or the seed the first time) and written back on change. */
export class Store {
  constructor(dataDir, seedFile) {
    this.file = path.join(dataDir, 'db.json');
    fs.mkdirSync(dataDir, { recursive: true });
    if (!fs.existsSync(this.file)) fs.copyFileSync(seedFile, this.file);
    this.data = JSON.parse(fs.readFileSync(this.file, 'utf8'));
  }

  rows(name) {
    this.data[name] = this.data[name] || [];
    return this.data[name];
  }

  save() {
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, `${JSON.stringify(this.data, null, 2)}\n`);
    fs.renameSync(tmp, this.file);
  }
}

/** A collection of the store with its fields: what the adapter turns into an admin resource. */
export class Collection {
  /**
   * @param {Store} store - The store.
   * @param {string} name - The collection, such as "books".
   * @param {Array<object>} fields - { path, type, isId, reference, required, unique, values }.
   */
  constructor(store, name, fields) {
    this.store = store;
    this.name = name;
    this.fields = fields;
  }
}

class JsonProperty extends BaseProperty {
  constructor(field, position) {
    super({ path: field.path, type: field.type || 'string', isId: !!field.isId, isSortable: true, position });
    this.field = field;
  }

  isEditable() {
    return !this.field.isId;
  }

  reference() {
    return this.field.reference || null;
  }

  // The values only: the admin takes their labels from the resource's options (properties.<path>.availableValues).
  availableValues() {
    return this.field.values ? this.field.values.map((o) => o.value) : null;
  }

  isRequired() {
    return !!this.field.required;
  }
}

/** Turns a form value into the value the field keeps: a number for a number or a reference, null for an empty one. */
function coerce(field, value) {
  if (value === undefined) return undefined;
  if (field.type === 'number' || field.type === 'reference') {
    if (value === null || value === '') return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : value;
  }
  return value === null ? '' : String(value);
}

export class JsonResource extends BaseResource {
  static isAdapterFor(raw) {
    return raw instanceof Collection;
  }

  constructor(collection) {
    super(collection);
    this.collection = collection;
    this.props = collection.fields.map((f, i) => new JsonProperty(f, i));
  }

  databaseName() {
    return 'library';
  }

  databaseType() {
    return 'JSON file';
  }

  id() {
    return this.collection.name;
  }

  properties() {
    return this.props;
  }

  property(p) {
    return this.props.find((prop) => prop.path() === p) || null;
  }

  rows() {
    return this.collection.store.rows(this.collection.name);
  }

  /** The rows a filter of the list keeps: a part of a text (any letter case), an equal number, value or reference. */
  matching(filter) {
    const filters = filter ? Object.values(filter.filters || {}) : [];
    return this.rows().filter((row) => filters.every(({ path: p, value }) => {
      const field = this.collection.fields.find((f) => f.path === p);
      const have = row[p];
      if (value && typeof value === 'object' && ('from' in value || 'to' in value)) {
        if (value.from !== undefined && value.from !== '' && !(Number(have) >= Number(value.from))) return false;
        if (value.to !== undefined && value.to !== '' && !(Number(have) <= Number(value.to))) return false;
        return true;
      }
      if (!field || field.isId || field.type === 'number' || field.type === 'reference' || field.values) {
        return String(have) === String(value);
      }
      return String(have ?? '').toLowerCase().includes(String(value).toLowerCase());
    }));
  }

  async count(filter) {
    return this.matching(filter).length;
  }

  async find(filter, { limit = 20, offset = 0, sort = {} } = {}) {
    const { sortBy, direction = 'asc' } = sort;
    const rows = this.matching(filter).slice();
    if (sortBy) {
      const field = this.collection.fields.find((f) => f.path === sortBy);
      const numeric = field && (field.isId || field.type === 'number' || field.type === 'reference');
      rows.sort((a, b) => {
        const x = a[sortBy];
        const y = b[sortBy];
        const order = numeric ? (Number(x) - Number(y)) : String(x ?? '').localeCompare(String(y ?? ''));
        return direction === 'desc' ? -order : order;
      });
    }
    return rows.slice(offset, offset + limit).map((row) => new BaseRecord({ ...row }, this));
  }

  async findOne(id) {
    const row = this.rows().find((r) => String(r.id) === String(id));
    return row ? new BaseRecord({ ...row }, this) : null;
  }

  async findMany(ids) {
    const wanted = ids.map(String);
    return this.rows().filter((r) => wanted.includes(String(r.id))).map((r) => new BaseRecord({ ...r }, this));
  }

  /** The values of a new or changed row, checked: required fields filled, unique fields unique. */
  checked(params, id) {
    const values = {};
    for (const field of this.collection.fields) {
      if (field.isId) continue;
      const v = coerce(field, params[field.path]);
      if (v !== undefined) values[field.path] = v;
    }
    const errors = {};
    const current = id === undefined ? {} : (this.rows().find((r) => String(r.id) === String(id)) || {});
    for (const field of this.collection.fields) {
      const v = field.path in values ? values[field.path] : current[field.path];
      if (field.required && (v === undefined || v === null || String(v).trim() === '')) {
        errors[field.path] = { message: `${field.label || field.path} is required.` };
      } else if (field.unique && v && this.rows().some((r) => String(r.id) !== String(id) && String(r[field.path]).toLowerCase() === String(v).toLowerCase())) {
        errors[field.path] = { message: `Another record already has this ${String(field.label || field.path).toLowerCase()}.` };
      } else if (field.values && v && !field.values.some((o) => o.value === v)) {
        errors[field.path] = { message: `Choose one of the values offered.` };
      } else if (field.type === 'number' && v !== null && v !== undefined && !Number.isFinite(v)) {
        errors[field.path] = { message: `${field.label || field.path} must be a number.` };
      } else if (field.min !== undefined && typeof v === 'number' && v < field.min) {
        errors[field.path] = { message: `${field.label || field.path} must be ${field.min} or more.` };
      }
    }
    if (Object.keys(errors).length) throw new ValidationError(errors);
    return values;
  }

  async create(params) {
    const values = this.checked(params);
    const rows = this.rows();
    const id = rows.reduce((max, r) => Math.max(max, Number(r.id)), 0) + 1;
    const row = { id, ...values };
    rows.push(row);
    this.collection.store.save();
    return { ...row };
  }

  async update(id, params) {
    const values = this.checked(params, id);
    const row = this.rows().find((r) => String(r.id) === String(id));
    if (!row) throw new Error(`There is no record ${id}.`);
    Object.assign(row, values);
    this.collection.store.save();
    return { ...row };
  }

  async delete(id) {
    const rows = this.rows();
    const at = rows.findIndex((r) => String(r.id) === String(id));
    if (at >= 0) {
      rows.splice(at, 1);
      this.collection.store.save();
    }
  }
}

export class JsonDatabase extends BaseDatabase {
  static isAdapterFor(raw) {
    return Array.isArray(raw) && raw.every((c) => c instanceof Collection);
  }

  constructor(collections) {
    super(collections);
    this.collections = collections;
  }

  resources() {
    return this.collections.map((c) => new JsonResource(c));
  }
}
