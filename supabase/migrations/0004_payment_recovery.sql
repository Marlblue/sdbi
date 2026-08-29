-- Run manually, once, in the Supabase SQL Editor for an existing project.
--
-- Lets a buyer get back to an unfinished payment. Before this, the Snap popup
-- was the only place the issued virtual-account number ever appeared: closing
-- it (or picking the wrong bank, since Snap has no back button once a VA is
-- issued) left the buyer with no way to see or resume the payment, even though
-- the VA stays payable for 24 hours.
--
-- `snap_redirect_url` is Midtrans' own hosted page for the same transaction, so
-- reopening it shows whatever the buyer already selected, so no need to store or
-- re-render per-channel payment details ourselves.

alter table orders add column if not exists snap_redirect_url text;
alter table orders add column if not exists payment_expires_at timestamptz;

-- Set once, by the webhook, when Midtrans reports the VA has been issued. Also
-- the idempotency guard for the "finish your payment" email: the conditional
-- update on `is null` is what stops Midtrans' notification retries from mailing
-- the buyer the same reminder several times.
alter table orders add column if not exists pending_notified_at timestamptz;
