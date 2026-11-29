import {sqliteTable,text,integer,primaryKey,index} from 'drizzle-orm/sqlite-core';
export const freeAIApprovals=sqliteTable('free_ai_approvals',{
 owner:text('owner').primaryKey(),approved:integer('approved').notNull(),revision:integer('revision').notNull(),updatedBy:text('updated_by').notNull(),updatedAt:text('updated_at').notNull()
});
export const projects=sqliteTable('projects',{
 owner:text('owner').notNull(),id:text('id').notNull(),title:text('title').notNull(),
 deck:text('deck').notNull(),revision:integer('revision').notNull(),bytes:integer('bytes').notNull(),
 createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull()
},t=>[primaryKey({columns:[t.owner,t.id]}),index('projects_owner_updated').on(t.owner,t.updatedAt)]);
export const aiJobs=sqliteTable('ai_jobs',{
 owner:text('owner').notNull(),requestId:text('request_id').notNull(),day:text('day').notNull(),
 operation:text('operation'),requestHash:text('request_hash'),outputJson:text('output_json'),createdAt:integer('created_at').notNull().default(0),updatedAt:integer('updated_at').notNull().default(0),
 status:text('status').notNull(),inputTokens:integer('input_tokens').notNull().default(0),outputTokens:integer('output_tokens').notNull().default(0)
},t=>[primaryKey({columns:[t.owner,t.requestId]}),index('ai_jobs_owner_day').on(t.owner,t.day)]);
// Written only by a future verified billing adapter, never by browser requests.
export const subscriptionAccounts=sqliteTable('subscription_accounts',{
 owner:text('owner').primaryKey(),subscriptionId:text('subscription_id').notNull(),revision:integer('revision').notNull(),
 paidThrough:text('paid_through').notNull(),cancelAtPeriodEnd:integer('cancel_at_period_end').notNull(),
 billingHold:integer('billing_hold').notNull().default(0),contentDeleted:integer('content_deleted').notNull().default(0),
 deletionClaim:text('deletion_claim'),lastBillingEvent:text('last_billing_event'),updatedAt:text('updated_at').notNull()
});

// Minimal replay receipts; never store raw payment payloads or customer content.
export const billingReceipts=sqliteTable('billing_receipts',{
 eventKey:text('event_key').primaryKey(),owner:text('owner').notNull(),
 subscriptionId:text('subscription_id').notNull(),revision:integer('revision').notNull(),
 appliedAt:text('applied_at').notNull()
});
// Test-only Stripe customer mapping and durable idempotency tokens.
export const stripeCustomers=sqliteTable('stripe_customers',{
 owner:text('owner').primaryKey(),customerId:text('customer_id').unique(),
 customerToken:text('customer_token').notNull(),checkoutToken:text('checkout_token').notNull(),
 checkoutSession:text('checkout_session'),priceId:text('price_id').notNull(),
 createdAt:integer('created_at').notNull(),checkoutStartedAt:integer('checkout_started_at').notNull()
});

// Internal credit grants and reservations. Never store briefs, assets or outputs here.
export const creditGrants=sqliteTable('credit_grants',{
 grantId:text('grant_id').primaryKey(),owner:text('owner').notNull(),
 credits:integer('credits').notNull(),startsAt:integer('starts_at').notNull(),
 expiresAt:integer('expires_at').notNull(),createdAt:integer('created_at').notNull()
},t=>[index('credit_grants_owner').on(t.owner)]);
export const creditReservations=sqliteTable('credit_reservations',{
 owner:text('owner').notNull(),requestId:text('request_id').notNull(),
 grantId:text('grant_id').notNull(),operation:text('operation').notNull(),
 quoteVersion:text('quote_version').notNull(),credits:integer('credits').notNull(),
 status:text('status').notNull(),createdAt:integer('created_at').notNull(),settledAt:integer('settled_at')
},t=>[primaryKey({columns:[t.owner,t.requestId]}),index('credit_reservations_grant_status').on(t.grantId,t.status),index('credit_reservations_owner_status').on(t.owner,t.status)]);
