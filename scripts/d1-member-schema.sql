-- Enzo Technology — Enterprise Client Member & Warranty Portal (Cloudflare D1 / SQLite)
-- Note: The Worker automatically initializes these tables on first API call via ensureMemberTables().
-- This file is kept as a clean reference and can also be executed manually with:
--   npx wrangler d1 execute enzo-member-db --remote --file=scripts/d1-member-schema.sql

CREATE TABLE IF NOT EXISTS members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  company_name TEXT NOT NULL,
  tax_id TEXT NOT NULL DEFAULT '',
  contact_name TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '',
  account_manager TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1,
  pwd_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_login_at TEXT DEFAULT NULL
);

CREATE TABLE IF NOT EXISTS equipment_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INTEGER NOT NULL,
  order_no TEXT NOT NULL DEFAULT '',
  customer_po TEXT NOT NULL DEFAULT '',
  invoice_no TEXT NOT NULL DEFAULT '',
  order_notes TEXT NOT NULL DEFAULT '',
  brand TEXT NOT NULL,
  model TEXT NOT NULL,
  product_url TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL DEFAULT 1,
  serial_number TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  purchase_date TEXT NOT NULL,
  warranty_months INTEGER NOT NULL DEFAULT 12,
  warranty_end_date TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_members_username ON members(username);
CREATE INDEX IF NOT EXISTS idx_equipment_member_id ON equipment_records(member_id);
CREATE INDEX IF NOT EXISTS idx_equipment_warranty_end ON equipment_records(warranty_end_date);
CREATE INDEX IF NOT EXISTS idx_equipment_order_no ON equipment_records(member_id, order_no);

CREATE TABLE IF NOT EXISTS repair_tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_no TEXT NOT NULL UNIQUE,
  member_id INTEGER NOT NULL,
  equipment_id INTEGER DEFAULT NULL,
  order_no TEXT NOT NULL DEFAULT '',
  customer_po TEXT NOT NULL DEFAULT '',
  invoice_no TEXT NOT NULL DEFAULT '',
  brand TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT '',
  serial_number TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  warranty_status TEXT NOT NULL DEFAULT '',
  warranty_end_date TEXT NOT NULL DEFAULT '',
  issue_type TEXT NOT NULL DEFAULT '設備故障報修',
  urgency TEXT NOT NULL DEFAULT '一般',
  contact_name TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  admin_reply TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_tickets_member_id ON repair_tickets(member_id);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON repair_tickets(status);
