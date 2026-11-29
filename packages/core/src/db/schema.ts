import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ['user', 'admin'] })
    .notNull()
    .default('user'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/** Server-side sessions. `id` is a SHA-256 hash of the cookie token, never the token itself. */
export const sessions = pgTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
);

/** What a contractor does: drives fit scoring and alerts. */
export const profiles = pgTable('profiles', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  companyName: text('company_name').notNull().default(''),
  naicsCodes: text('naics_codes')
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  states: text('states')
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  certifications: text('certifications')
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  alertsEnabled: boolean('alerts_enabled').notNull().default(true),
  alertMinScore: integer('alert_min_score').notNull().default(50),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/** A contract opportunity as ingested from SAM.gov (normalized + raw copy). */
export const opportunities = pgTable(
  'opportunities',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    noticeId: text('notice_id').notNull().unique(),
    title: text('title').notNull(),
    solicitationNumber: text('solicitation_number'),
    agency: text('agency'),
    noticeType: text('notice_type'),
    setAsideCode: text('set_aside_code'),
    setAsideDescription: text('set_aside_description'),
    naicsCode: text('naics_code'),
    postedDate: timestamp('posted_date', { withTimezone: true }),
    responseDeadline: timestamp('response_deadline', { withTimezone: true }),
    placeCity: text('place_city'),
    placeState: text('place_state'),
    uiLink: text('ui_link'),
    active: boolean('active').notNull().default(true),
    raw: jsonb('raw').notNull(),
    firstSeenAt: timestamp('first_seen_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('opportunities_naics_idx').on(t.naicsCode),
    index('opportunities_state_idx').on(t.placeState),
    index('opportunities_deadline_idx').on(t.responseDeadline),
  ],
);

export const savedOpportunities = pgTable(
  'saved_opportunities',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    opportunityId: uuid('opportunity_id')
      .notNull()
      .references(() => opportunities.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.opportunityId] })],
);

/** One row per ingest attempt: powers the admin "feed health" page. */
export const ingestRuns = pgTable('ingest_runs', {
  id: uuid('id').primaryKey().defaultRandom(),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp('finished_at', { withTimezone: true }),
  status: text('status', { enum: ['running', 'success', 'rate_limited', 'failed'] }).notNull(),
  fetched: integer('fetched').notNull().default(0),
  created: integer('created').notNull().default(0),
  updated: integer('updated').notNull().default(0),
  alertsSent: integer('alerts_sent').notNull().default(0),
  error: text('error'),
});

/** Prevents emailing the same opportunity to the same user twice. */
export const alertLog = pgTable(
  'alert_log',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    opportunityId: uuid('opportunity_id')
      .notNull()
      .references(() => opportunities.id, { onDelete: 'cascade' }),
    sentAt: timestamp('sent_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.opportunityId] })],
);

export type User = typeof users.$inferSelect;
export type Profile = typeof profiles.$inferSelect;
export type Opportunity = typeof opportunities.$inferSelect;
export type NewOpportunity = typeof opportunities.$inferInsert;
export type IngestRun = typeof ingestRuns.$inferSelect;
