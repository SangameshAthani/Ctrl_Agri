import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

// 1. User / farmer profile
export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  contactType: text('contact_type').notNull(), // 'phone' | 'email'
  contactValue: text('contact_value').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('farmer'), // 'farmer' | 'expert' | 'admin'
  village: text('village').notNull(),
  district: text('district').notNull(),
  state: text('state').notNull(),
  preferredLanguage: text('preferred_language').notNull().default('en'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// 2. Farm
export const farms = pgTable('farms', {
  id: uuid('id').defaultRandom().primaryKey(),
  farmerId: uuid('farmer_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  area: doublePrecision('area').notNull(),
  areaUnit: text('area_unit').notNull(), // 'acres' | 'guntas' | 'hectares'
  areaSqMeters: doublePrecision('area_sq_meters').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 3. Crop cycle
export const cropCycles = pgTable('crop_cycles', {
  id: uuid('id').defaultRandom().primaryKey(),
  farmId: uuid('farm_id')
    .notNull()
    .references(() => farms.id, { onDelete: 'cascade' }),
  farmerId: uuid('farmer_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  crop: text('crop').notNull(), // 'tomato' | 'rice' | 'cotton'
  variety: text('variety'),
  sowingDate: text('sowing_date').notNull(), // YYYY-MM-DD
  soilType: text('soil_type'),
  irrigationMethod: text('irrigation_method'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 4. Agronomy schedule and version
export const agronomySchedules = pgTable('agronomy_schedules', {
  id: uuid('id').defaultRandom().primaryKey(),
  crop: text('crop').notNull(),
  version: text('version').notNull(),
  sourceName: text('source_name').notNull(),
  reviewedAt: text('reviewed_at').notNull(),
  isApproved: boolean('is_approved').notNull().default(false),
  stagesJson: jsonb('stages_json').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 5. Weekly visit
export const weeklyVisits = pgTable('weekly_visits', {
  id: uuid('id').defaultRandom().primaryKey(),
  cycleId: uuid('cycle_id')
    .notNull()
    .references(() => cropCycles.id, { onDelete: 'cascade' }),
  farmerId: uuid('farmer_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  visitDate: text('visit_date').notNull(), // YYYY-MM-DD
  visitNotes: text('visit_notes'),
  validSampleCount: integer('valid_sample_count').notNull(),
  analysisStatus: text('analysis_status').notNull().default('not-connected'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 6. Visit sample
export const visitSamples = pgTable('visit_samples', {
  id: uuid('id').defaultRandom().primaryKey(),
  visitId: uuid('visit_id')
    .notNull()
    .references(() => weeklyVisits.id, { onDelete: 'cascade' }),
  farmerId: uuid('farmer_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  slot: integer('slot').notNull(),
  storageObjectKey: text('storage_object_key').notNull(),
  mimeType: text('mime_type').notNull(),
  width: integer('width'),
  height: integer('height'),
  qualityStatus: text('quality_status').notNull(),
  fieldZone: text('field_zone'),
  observationNote: text('observation_note'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 7. Analysis result
export const analysisResults = pgTable('analysis_results', {
  id: uuid('id').defaultRandom().primaryKey(),
  visitId: uuid('visit_id')
    .notNull()
    .references(() => weeklyVisits.id, { onDelete: 'cascade' }),
  sampleId: uuid('sample_id').references(() => visitSamples.id, {
    onDelete: 'set null',
  }),
  modelVersion: text('model_version').notNull(),
  supportStatus: text('support_status').notNull(),
  predictedObservation: text('predicted_observation'),
  confidenceScore: doublePrecision('confidence_score'),
  isDemo: boolean('is_demo').notNull().default(true),
  agronomyApproved: boolean('agronomy_approved').notNull().default(false),
  analyzedAt: timestamp('analyzed_at', { withTimezone: true }).defaultNow().notNull(),
});

// 8. Maintenance task
export const maintenanceTasks = pgTable('maintenance_tasks', {
  id: uuid('id').defaultRandom().primaryKey(),
  cycleId: uuid('cycle_id')
    .notNull()
    .references(() => cropCycles.id, { onDelete: 'cascade' }),
  farmerId: uuid('farmer_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  taskKey: text('task_key').notNull(),
  title: text('title').notNull(),
  completed: boolean('completed').notNull().default(false),
  reminderDate: text('reminder_date').notNull(),
  snoozedCount: integer('snoozed_count').notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// 9. Treatment / expert review record
export const expertReviews = pgTable('expert_reviews', {
  id: uuid('id').defaultRandom().primaryKey(),
  visitId: uuid('visit_id')
    .notNull()
    .references(() => weeklyVisits.id, { onDelete: 'cascade' }),
  reviewerId: uuid('reviewer_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  status: text('status').notNull().default('pending'), // 'pending' | 'reviewed' | 'retake-requested'
  notes: text('notes'),
  treatmentApproved: boolean('treatment_approved').notNull().default(false),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 10. Notification
export const notifications = pgTable('notifications', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  body: text('body').notNull(),
  readAt: timestamp('read_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 11. Audit event
export const auditEvents = pgTable('audit_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  actorUserId: uuid('actor_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  action: text('action').notNull(),
  resourceType: text('resource_type').notNull(),
  resourceId: text('resource_id').notNull(),
  metadataJson: jsonb('metadata_json'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
