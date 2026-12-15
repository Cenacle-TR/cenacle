-- +goose Up
-- Sessions handed to the desktop or mobile app (ADR 0074): the mobile app
-- carries its session in the web view's cookie, and these sessions keep
-- working while the administrators turn the web app off.
ALTER TABLE sessions ADD COLUMN app boolean NOT NULL DEFAULT false;

-- +goose Down
ALTER TABLE sessions DROP COLUMN app;
