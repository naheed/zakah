/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/** A small in-memory Supabase, with the calls that the edge functions make. */
import { runtime } from "./runtime";

export type Row = Record<string, unknown>;
type Result = { data: unknown; error: { message: string } | null };

export const SERVICE_KEY = "service-key";
export const ANON_KEY = "anon-key";

/** Tables that row level security lets anyone read. The service key can use every table. */
const PUBLIC_TABLES = ["zakat_usage_aggregates", "nisab_values"];

export class FakeDatabase {
  tables: Record<string, Row[]> = {};
  users: Record<string, { id: string; email?: string; identities?: { provider: string; identity_data?: Row }[] }> = {};
  deletedUsers: string[] = [];
  /** Calls that must fail, such as "delete donations" or "rpc increment_usage_aggregate". */
  failing = new Set<string>();
  /** The real server cuts longer answers off here, and does not say so. */
  maxRows = Infinity;
  /** Everything that was added to the usage counts. */
  counted: Row[] = [];
  rpcs: Record<string, (args: Row) => unknown> = { increment_counters: ({ p_counts }) => { this.counted.push(...p_counts as Row[]); } };

  rows(table: string): Row[] {
    return (this.tables[table] ??= []);
  }
}

class Query implements PromiseLike<Result> {
  private action: "select" | "insert" | "upsert" | "update" | "delete" = "select";
  private values: Row[] = [];
  private filters: ((row: Row) => boolean)[] = [];
  private options: { onConflict?: string; ignoreDuplicates?: boolean } = {};
  private one?: "single" | "maybeSingle";
  private returning = false;
  private sort?: { column: string; ascending: boolean };
  private max = Infinity;

  constructor(private db: FakeDatabase, private table: string, private key: string) {}

  select(_columns?: string) { this.returning = true; return this; }
  insert(values: Row | Row[]) { return this.write("insert", values); }
  upsert(values: Row | Row[], options = {}) { this.options = options; return this.write("upsert", values); }
  update(values: Row) { return this.write("update", values); }
  delete() { this.action = "delete"; return this; }
  eq(column: string, value: unknown) { this.filters.push(row => row[column] === value); return this; }
  is(column: string, value: null) { this.filters.push(row => (row[column] ?? null) === value); return this; }
  gt(column: string, value: string) { this.filters.push(row => String(row[column]) > value); return this; }
  lt(column: string, value: string) { this.filters.push(row => String(row[column]) < value); return this; }
  /** Knows the one filter that is used: rows whose payload is missing or in another format. */
  or(filter: string) {
    if (filter !== 'encrypted_payload.is.null,encrypted_payload.not.like."v1:%"') throw new Error(`Unknown filter ${filter}`);
    this.filters.push(row => !String(row.encrypted_payload ?? "").startsWith("v1:"));
    return this;
  }
  in(column: string, values: unknown[]) { this.filters.push(row => values.includes(row[column])); return this; }
  order(column: string, { ascending = true } = {}) { this.sort = { column, ascending }; return this; }
  limit(max: number) { this.max = max; return this; }
  single() { this.one = "single"; return this; }
  maybeSingle() { this.one = "maybeSingle"; return this; }

  then<A, B>(done?: ((value: Result) => A | PromiseLike<A>) | null, failed?: ((reason: unknown) => B | PromiseLike<B>) | null) {
    return Promise.resolve().then(() => this.run()).then(done, failed);
  }

  private write(action: "insert" | "upsert" | "update", values: Row | Row[]) {
    this.action = action;
    this.values = [values].flat();
    return this;
  }

  private run(): Result {
    if (this.db.failing.has(`${this.action} ${this.table}`)) {
      return { data: null, error: { message: `${this.action} ${this.table} failed` } };
    }
    if (this.key !== SERVICE_KEY && (this.action !== "select" || !PUBLIC_TABLES.includes(this.table))) {
      return this.action === "select"
        ? this.answer([])
        : { data: null, error: { message: "new row violates row-level security policy" } };
    }

    const rows = this.db.rows(this.table);
    const matches = rows.filter(row => this.filters.every(filter => filter(row)));

    if (this.action === "delete") {
      this.db.tables[this.table] = rows.filter(row => !matches.includes(row));
      return this.answer(matches);
    }
    if (this.action === "update") {
      matches.forEach(row => Object.assign(row, this.values[0]));
      return this.answer(matches);
    }
    if (this.action === "select") {
      const { sort } = this;
      const sorted = sort
        ? [...matches].sort((a, b) => String(a[sort.column]).localeCompare(String(b[sort.column])) * (sort.ascending ? 1 : -1))
        : matches;
      return this.answer(sorted.slice(0, Math.min(this.max, this.db.maxRows)));
    }

    const written: Row[] = [];
    const conflictColumns = this.action === "upsert" ? (this.options.onConflict ?? "id").split(",") : [];
    for (const value of this.values) {
      const existing = conflictColumns.length > 0
        && rows.find(row => conflictColumns.every(column => value[column] !== undefined && row[column] === value[column]));
      if (existing) {
        if (this.options.ignoreDuplicates) continue;
        Object.assign(existing, value);
        written.push(existing);
      } else {
        const row = { id: `${this.table}-${rows.length + 1}`, ...value };
        rows.push(row);
        written.push(row);
      }
    }
    return this.answer(written);
  }

  private answer(rows: Row[]): Result {
    if (!this.one) return { data: this.returning ? structuredClone(rows) : null, error: null };
    if (rows.length > 1 || (rows.length === 0 && this.one === "single")) {
      return { data: null, error: { message: `expected one row, found ${rows.length}` } };
    }
    return { data: structuredClone(rows[0] ?? null), error: null };
  }
}

export function createClient(_url: string, key: string, options?: { global?: { headers?: { Authorization?: string } } }) {
  const db = runtime.database;
  return {
    from: (table: string) => new Query(db, table, key),
    rpc: async (name: string, args: Row): Promise<Result> => {
      if (db.failing.has(`rpc ${name}`) || !db.rpcs[name]) return { data: null, error: { message: `${name} failed` } };
      return { data: db.rpcs[name](args), error: null };
    },
    auth: {
      getUser: async (token = options?.global?.headers?.Authorization?.replace("Bearer ", "")) => {
        const user = db.users[token ?? ""] ?? null;
        return { data: { user }, error: user ? null : { message: "invalid token" } };
      },
      admin: {
        deleteUser: async (id: string) => {
          if (key !== SERVICE_KEY) return { error: { message: "not allowed" } };
          if (db.failing.has("deleteUser")) return { error: { message: "deleteUser failed" } };
          db.deletedUsers.push(id);
          return { error: null };
        },
      },
    },
  };
}
