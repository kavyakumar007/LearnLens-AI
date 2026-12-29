CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;
CREATE SCHEMA learnlens;
CREATE ROLE lens_runtime LOGIN NOINHERIT NOBYPASSRLS;
ALTER ROLE lens_runtime SET search_path = learnlens, extensions;
REVOKE ALL ON SCHEMA learnlens FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA learnlens, extensions TO lens_runtime;
SET LOCAL search_path = learnlens, extensions;
CREATE TABLE plans (
	id VARCHAR NOT NULL,
	spaces INTEGER NOT NULL,
	mb INTEGER NOT NULL,
	asks INTEGER NOT NULL,
	minutes INTEGER NOT NULL,
	quizzes INTEGER NOT NULL,
	price INTEGER NOT NULL,
	PRIMARY KEY (id)
);
ALTER TABLE "plans" ENABLE ROW LEVEL SECURITY;
CREATE POLICY backend_only ON "plans" FOR ALL TO lens_runtime USING (true) WITH CHECK (true);
CREATE TABLE profiles (
	id VARCHAR NOT NULL,
	created FLOAT,
	email VARCHAR,
	password VARCHAR NOT NULL,
	plan VARCHAR NOT NULL,
	consent BOOLEAN NOT NULL,
	goal VARCHAR NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (email)
);
CREATE INDEX ix_profiles_created ON profiles (created);
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;
CREATE POLICY backend_only ON "profiles" FOR ALL TO lens_runtime USING (true) WITH CHECK (true);
CREATE TABLE events (
	id VARCHAR NOT NULL,
	created FLOAT,
	owner VARCHAR NOT NULL,
	name VARCHAR NOT NULL,
	target VARCHAR NOT NULL,
	value FLOAT NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(owner) REFERENCES profiles (id) ON DELETE CASCADE
);
CREATE INDEX ix_events_created ON events (created);
CREATE INDEX ix_events_owner ON events (owner);
ALTER TABLE "events" ENABLE ROW LEVEL SECURITY;
CREATE POLICY backend_only ON "events" FOR ALL TO lens_runtime USING (true) WITH CHECK (true);
CREATE TABLE feedback (
	id VARCHAR NOT NULL,
	created FLOAT,
	owner VARCHAR NOT NULL,
	category VARCHAR NOT NULL,
	body VARCHAR NOT NULL,
	status VARCHAR NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(owner) REFERENCES profiles (id) ON DELETE CASCADE
);
CREATE INDEX ix_feedback_created ON feedback (created);
CREATE INDEX ix_feedback_owner ON feedback (owner);
ALTER TABLE "feedback" ENABLE ROW LEVEL SECURITY;
CREATE POLICY backend_only ON "feedback" FOR ALL TO lens_runtime USING (true) WITH CHECK (true);
CREATE TABLE sessions (
	id VARCHAR NOT NULL,
	created FLOAT,
	owner VARCHAR NOT NULL,
	expires FLOAT NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(owner) REFERENCES profiles (id) ON DELETE CASCADE
);
CREATE INDEX ix_sessions_created ON sessions (created);
CREATE INDEX ix_sessions_owner ON sessions (owner);
ALTER TABLE "sessions" ENABLE ROW LEVEL SECURITY;
CREATE POLICY backend_only ON "sessions" FOR ALL TO lens_runtime USING (true) WITH CHECK (true);
CREATE TABLE workspaces (
	id VARCHAR NOT NULL,
	created FLOAT,
	owner VARCHAR NOT NULL,
	name VARCHAR NOT NULL,
	subject VARCHAR NOT NULL,
	description VARCHAR NOT NULL,
	exam VARCHAR NOT NULL,
	icon VARCHAR NOT NULL,
	color VARCHAR NOT NULL,
	pinned BOOLEAN NOT NULL,
	archived BOOLEAN NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(owner) REFERENCES profiles (id) ON DELETE CASCADE
);
CREATE INDEX ix_workspaces_created ON workspaces (created);
CREATE INDEX ix_workspaces_owner ON workspaces (owner);
ALTER TABLE "workspaces" ENABLE ROW LEVEL SECURITY;
CREATE POLICY backend_only ON "workspaces" FOR ALL TO lens_runtime USING (true) WITH CHECK (true);
CREATE TABLE conversations (
	id VARCHAR NOT NULL,
	created FLOAT,
	wid VARCHAR NOT NULL,
	owner VARCHAR NOT NULL,
	title VARCHAR NOT NULL,
	pinned BOOLEAN NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(wid) REFERENCES workspaces (id) ON DELETE CASCADE,
	FOREIGN KEY(owner) REFERENCES profiles (id) ON DELETE CASCADE
);
CREATE INDEX ix_conversations_created ON conversations (created);
CREATE INDEX ix_conversations_owner ON conversations (owner);
CREATE INDEX ix_conversations_wid ON conversations (wid);
ALTER TABLE "conversations" ENABLE ROW LEVEL SECURITY;
CREATE POLICY backend_only ON "conversations" FOR ALL TO lens_runtime USING (true) WITH CHECK (true);
CREATE TABLE members (
	id VARCHAR NOT NULL,
	created FLOAT,
	wid VARCHAR NOT NULL,
	email VARCHAR NOT NULL,
	role VARCHAR NOT NULL,
	accepted BOOLEAN NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (wid, email),
	FOREIGN KEY(wid) REFERENCES workspaces (id) ON DELETE CASCADE
);
CREATE INDEX ix_members_created ON members (created);
CREATE INDEX ix_members_wid ON members (wid);
ALTER TABLE "members" ENABLE ROW LEVEL SECURITY;
CREATE POLICY backend_only ON "members" FOR ALL TO lens_runtime USING (true) WITH CHECK (true);
CREATE TABLE sources (
	id VARCHAR NOT NULL,
	created FLOAT,
	wid VARCHAR NOT NULL,
	name VARCHAR NOT NULL,
	ext VARCHAR NOT NULL,
	kind VARCHAR NOT NULL,
	digest VARCHAR NOT NULL,
	size BIGINT NOT NULL,
	status VARCHAR NOT NULL,
	error VARCHAR NOT NULL,
	updated FLOAT NOT NULL,
	seconds FLOAT NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (wid, digest),
	FOREIGN KEY(wid) REFERENCES workspaces (id) ON DELETE CASCADE
);
CREATE INDEX ix_sources_created ON sources (created);
CREATE INDEX ix_sources_wid ON sources (wid);
ALTER TABLE "sources" ENABLE ROW LEVEL SECURITY;
CREATE POLICY backend_only ON "sources" FOR ALL TO lens_runtime USING (true) WITH CHECK (true);
CREATE TABLE chunks (
	id VARCHAR NOT NULL,
	created FLOAT,
	sid VARCHAR NOT NULL,
	seq INTEGER NOT NULL,
	body VARCHAR NOT NULL,
	loc JSON NOT NULL,
	model VARCHAR NOT NULL,
	embedding VECTOR(384),
	PRIMARY KEY (id),
	FOREIGN KEY(sid) REFERENCES sources (id) ON DELETE CASCADE
);
CREATE INDEX ix_chunks_created ON chunks (created);
CREATE INDEX ix_chunks_sid ON chunks (sid);
ALTER TABLE "chunks" ENABLE ROW LEVEL SECURITY;
CREATE POLICY backend_only ON "chunks" FOR ALL TO lens_runtime USING (true) WITH CHECK (true);
CREATE TABLE items (
	id VARCHAR NOT NULL,
	created FLOAT,
	wid VARCHAR NOT NULL,
	owner VARCHAR NOT NULL,
	kind VARCHAR NOT NULL,
	title VARCHAR NOT NULL,
	body VARCHAR NOT NULL,
	payload JSON NOT NULL,
	refs JSON NOT NULL,
	saved BOOLEAN NOT NULL,
	vote INTEGER NOT NULL,
	thread VARCHAR,
	PRIMARY KEY (id),
	FOREIGN KEY(wid) REFERENCES workspaces (id) ON DELETE CASCADE,
	FOREIGN KEY(owner) REFERENCES profiles (id) ON DELETE CASCADE,
	FOREIGN KEY(thread) REFERENCES conversations (id) ON DELETE CASCADE
);
CREATE INDEX ix_items_created ON items (created);
CREATE INDEX ix_items_owner ON items (owner);
CREATE INDEX ix_items_wid ON items (wid);
ALTER TABLE "items" ENABLE ROW LEVEL SECURITY;
CREATE POLICY backend_only ON "items" FOR ALL TO lens_runtime USING (true) WITH CHECK (true);
CREATE INDEX semantic ON chunks USING hnsw (embedding vector_cosine_ops);
INSERT INTO plans (id, spaces, mb, asks, minutes, quizzes, price) VALUES
('Free',3,100,10,30,3,0),('Student Pro',20,5120,100,600,30,149),('Group',50,20480,300,1200,100,499);
REVOKE ALL ON ALL TABLES IN SCHEMA learnlens FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA learnlens TO lens_runtime;
REVOKE INSERT, UPDATE, DELETE ON plans FROM lens_runtime;
