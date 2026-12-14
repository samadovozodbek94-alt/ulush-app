CREATE TABLE household (id INTEGER PRIMARY KEY, rev INTEGER NOT NULL, tag TEXT NOT NULL, members TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE ledger (part INTEGER PRIMARY KEY, body TEXT NOT NULL);
