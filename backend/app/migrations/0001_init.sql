-- What the coach saves. Match data is not here: it stays in the JSON files.
-- Never edit a migration that is already on main. Add 0002_<name>.sql instead.
-- owner_id is one browser, so visitors of a shared demo do not see each other's rows.

CREATE TABLE plan_items (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner_id   TEXT NOT NULL,
    source     TEXT NOT NULL,
    team       TEXT,
    map        TEXT,
    text       TEXT NOT NULL,
    ref        TEXT,
    data       JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (owner_id, ref)
);

CREATE TABLE round_lab_boards (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner_id   TEXT NOT NULL,
    team       TEXT NOT NULL,
    map        TEXT NOT NULL,
    second     INTEGER NOT NULL,
    players    JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE quiz_attempts (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner_id     TEXT NOT NULL,
    team         TEXT NOT NULL,
    map          TEXT NOT NULL,
    match_id     TEXT NOT NULL,
    round_number INTEGER NOT NULL,
    guess        TEXT NOT NULL,
    ai_guess     TEXT NOT NULL,
    answer       TEXT NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE coach_messages (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner_id   TEXT NOT NULL,
    menu       TEXT NOT NULL,
    role       TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content    TEXT NOT NULL,
    mood       TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE preferences (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner_id   TEXT NOT NULL,
    key        TEXT NOT NULL,
    value      JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (owner_id, key)
);

CREATE INDEX round_lab_boards_owner ON round_lab_boards (owner_id, id);
CREATE INDEX quiz_attempts_owner ON quiz_attempts (owner_id, id);
CREATE INDEX coach_messages_owner ON coach_messages (owner_id, id);
