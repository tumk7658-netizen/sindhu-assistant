-- Additive only: stores user-generated Creative Studio images. No existing table is altered.
CREATE TABLE IF NOT EXISTS creative_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  prompt TEXT NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  data BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS creative_images_user_created_idx ON creative_images(user_id, created_at DESC);
