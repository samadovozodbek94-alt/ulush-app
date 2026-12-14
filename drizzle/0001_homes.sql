CREATE TABLE homes (
 household_id TEXT PRIMARY KEY, rev INTEGER NOT NULL, tag TEXT NOT NULL,
 title TEXT NOT NULL, invite TEXT UNIQUE, group_id TEXT UNIQUE,
 state TEXT NOT NULL, members TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE routes (
 kind TEXT NOT NULL, value TEXT NOT NULL, household_id TEXT NOT NULL REFERENCES homes(household_id),
 member_no INTEGER NOT NULL, PRIMARY KEY(kind,value)
);
--> statement-breakpoint
CREATE INDEX routes_home ON routes(household_id);
--> statement-breakpoint
CREATE TABLE personal (
 household_id TEXT NOT NULL REFERENCES homes(household_id), uid TEXT NOT NULL,
 expense_id TEXT NOT NULL, body TEXT NOT NULL, stamp TEXT NOT NULL,
 PRIMARY KEY(household_id,uid,expense_id)
);
--> statement-breakpoint
CREATE TABLE weeks (
 household_id TEXT NOT NULL REFERENCES homes(household_id), closed INTEGER NOT NULL,
 body TEXT NOT NULL, PRIMARY KEY(household_id,closed)
);
--> statement-breakpoint
CREATE TABLE deliveries (
 id TEXT PRIMARY KEY, household_id TEXT NOT NULL REFERENCES homes(household_id),
 recipient TEXT NOT NULL, message TEXT NOT NULL, next_try INTEGER NOT NULL,
 lease TEXT, until_ms INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX delivery_due ON deliveries(next_try);
--> statement-breakpoint
CREATE TABLE attempts(bucket TEXT PRIMARY KEY, starts INTEGER NOT NULL, hits INTEGER NOT NULL);
