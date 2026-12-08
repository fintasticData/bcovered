-- Persist customer/broker repair booking confirmation for cross-role visibility.
ALTER TABLE claims
  ADD COLUMN IF NOT EXISTS booking_confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS booking_confirmed_by uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS booking_slot_label text;

COMMENT ON COLUMN claims.booking_confirmed_at IS 'When the repair booking was confirmed (customer or broker).';
COMMENT ON COLUMN claims.booking_slot_label IS 'Human-readable slot label confirmed for the repair.';
