-- Allwyn Colony Water Bill: Postgres schema (read from the live Floot database).
-- Run once on a new, empty Neon database (Neon console -> SQL Editor).

create type admin_role    as enum ('super_admin','treasurer','secretary');
create type apply_to_pref as enum ('arrears','current');
create type ledger_kind   as enum ('opening_arrears','bill','payment');
create type pay_mode      as enum ('upi','cash','cheque','dd','bank_transfer');

create sequence receipt_no_seq start 1001;

create table admins (
  id            serial primary key,
  name          text not null unique,
  role          admin_role not null,
  password_hash text not null,
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

create table admin_sessions (
  token_hash text primary key,
  admin_id   integer not null references admins(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table consumers (
  id             serial primary key,
  plot_no        text not null unique,
  name           text not null,
  phone          text,
  login_code     text not null,
  monthly_tariff integer not null default 300 check (monthly_tariff >= 0),
  active         boolean not null default true,
  created_at     timestamptz not null default now()
);
create index consumers_phone_idx on consumers (phone);

create table bill_runs (
  id           serial primary key,
  period       text not null unique check (period ~ '^[0-9]{4}-[0-9]{2}$'),
  approved_by  integer not null references admins(id),
  approved_at  timestamptz not null default now(),
  bill_count   integer not null,
  total_amount integer not null
);

create table ledger_entries (
  id          serial primary key,
  consumer_id integer not null references consumers(id),
  kind        ledger_kind not null,
  period      text check (period is null or period ~ '^[0-9]{4}-[0-9]{2}$'),
  amount      integer not null check (amount > 0),
  note        text,
  pay_date    date,
  pay_mode    pay_mode,
  ref_no      text,
  apply_to    apply_to_pref,
  created_by  integer references admins(id),
  created_at  timestamptz not null default now(),
  voided_at   timestamptz,
  voided_by   integer references admins(id),
  void_reason text,
  check (kind <> 'bill' or period is not null),
  check (kind <> 'payment' or (pay_date is not null and pay_mode is not null))
);
create index ledger_consumer_idx on ledger_entries (consumer_id, kind);
create unique index ledger_one_bill_per_period on ledger_entries (consumer_id, period)
  where kind = 'bill' and voided_at is null;
create unique index ledger_one_opening_per_consumer on ledger_entries (consumer_id)
  where kind = 'opening_arrears' and voided_at is null;

create table payment_allocations (
  id         serial primary key,
  payment_id integer not null references ledger_entries(id),
  target_id  integer not null references ledger_entries(id),
  amount     integer not null check (amount > 0),
  created_at timestamptz not null default now()
);
create index alloc_payment_idx on payment_allocations (payment_id);
create index alloc_target_idx  on payment_allocations (target_id);

create table receipts (
  id          serial primary key,
  receipt_no  text not null,
  payment_id  integer not null references ledger_entries(id),
  approved_by integer not null references admins(id),
  approved_at timestamptz not null default now(),
  voided_at   timestamptz
);
create unique index receipts_live_no      on receipts (receipt_no) where voided_at is null;
create unique index receipts_live_payment on receipts (payment_id) where voided_at is null;

create table login_attempts (
  id         serial primary key,
  ip         text not null,
  scope      text not null,
  created_at timestamptz not null default now()
);
create index login_attempts_idx on login_attempts (ip, scope, created_at);

-- Passkey tables are kept so the schema matches the generated types; the app can run without using them.
create table passkey_credentials (
  id             bigserial primary key,
  account_type   text not null check (account_type in ('admin','consumer')),
  account_id     bigint not null,
  credential_id  text not null unique,
  public_key     bytea not null,
  counter        bigint not null default 0,
  transports     text[] not null default '{}',
  device_name    text,
  created_at     timestamptz not null default now(),
  last_used_at   timestamptz
);
create index passkey_credentials_account_idx on passkey_credentials (account_type, account_id);

create table passkey_challenges (
  id           bigserial primary key,
  challenge    text not null,
  account_type text not null check (account_type in ('admin','consumer')),
  account_id   bigint not null,
  purpose      text not null check (purpose in ('register','authenticate')),
  expires_at   timestamptz not null,
  created_at   timestamptz not null default now()
);
create index passkey_challenges_expiry_idx on passkey_challenges (expires_at);
