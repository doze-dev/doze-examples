-- Double-entry ledger: every movement of money is two or more lines whose
-- debits and credits are equal, so the books always balance.
CREATE TABLE ledger_entries (
    id           bigserial PRIMARY KEY,
    payment_id   uuid NOT NULL REFERENCES payments (id),
    account      text NOT NULL,
    debit_pence  bigint NOT NULL DEFAULT 0 CHECK (debit_pence >= 0),
    credit_pence bigint NOT NULL DEFAULT 0 CHECK (credit_pence >= 0),
    memo         text NOT NULL,
    at           timestamptz NOT NULL DEFAULT now(),
    CHECK ((debit_pence = 0) <> (credit_pence = 0))
);

CREATE INDEX ledger_entries_account ON ledger_entries (account);
