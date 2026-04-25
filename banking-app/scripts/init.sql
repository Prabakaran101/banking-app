-- ─────────────────────────────────────────────
-- Banking App – Initial Schema & Seed Data
-- ─────────────────────────────────────────────

CREATE DATABASE IF NOT EXISTS bankingdb;
USE bankingdb;

-- Users (both managers and customers)
CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  full_name     VARCHAR(100)        NOT NULL,
  email         VARCHAR(150)        NOT NULL UNIQUE,
  password_hash VARCHAR(255)        NOT NULL,
  role          ENUM('admin','manager','customer') NOT NULL DEFAULT 'customer',
  phone         VARCHAR(20),
  address       TEXT,
  is_active     BOOLEAN             NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMP           NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP           NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_email (email),
  INDEX idx_role  (role)
);

-- Accounts
CREATE TABLE IF NOT EXISTS accounts (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  account_number VARCHAR(20)         NOT NULL UNIQUE,
  user_id        INT                 NOT NULL,
  account_type   ENUM('savings','current','fixed_deposit') NOT NULL DEFAULT 'savings',
  balance        DECIMAL(15,2)       NOT NULL DEFAULT 0.00,
  currency       VARCHAR(3)          NOT NULL DEFAULT 'USD',
  status         ENUM('active','frozen','closed') NOT NULL DEFAULT 'active',
  created_at     TIMESTAMP           NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP           NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_account_number (account_number)
);

-- Transactions
CREATE TABLE IF NOT EXISTS transactions (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  transaction_ref  VARCHAR(36)         NOT NULL UNIQUE,
  from_account_id  INT,
  to_account_id    INT,
  amount           DECIMAL(15,2)       NOT NULL,
  transaction_type ENUM('deposit','withdrawal','transfer','fee') NOT NULL,
  status           ENUM('pending','completed','failed','reversed') NOT NULL DEFAULT 'completed',
  description      VARCHAR(255),
  created_at       TIMESTAMP           NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (from_account_id) REFERENCES accounts(id) ON DELETE SET NULL,
  FOREIGN KEY (to_account_id)   REFERENCES accounts(id) ON DELETE SET NULL,
  INDEX idx_from_account (from_account_id),
  INDEX idx_to_account   (to_account_id),
  INDEX idx_created_at   (created_at)
);

-- Loans
CREATE TABLE IF NOT EXISTS loans (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  user_id         INT                NOT NULL,
  account_id      INT                NOT NULL,
  loan_type       ENUM('personal','home','auto','education') NOT NULL,
  principal       DECIMAL(15,2)      NOT NULL,
  interest_rate   DECIMAL(5,2)       NOT NULL,
  tenure_months   INT                NOT NULL,
  emi_amount      DECIMAL(15,2)      NOT NULL,
  disbursed_on    DATE,
  status          ENUM('pending','approved','active','closed','rejected') NOT NULL DEFAULT 'pending',
  created_at      TIMESTAMP          NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)    REFERENCES users(id)    ON DELETE CASCADE,
  FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
  INDEX idx_user_loans (user_id)
);

-- Audit log
CREATE TABLE IF NOT EXISTS audit_logs (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT,
  action     VARCHAR(100)  NOT NULL,
  details    JSON,
  ip_address VARCHAR(45),
  created_at TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_user_audit (user_id),
  INDEX idx_action     (action)
);

-- ─── Seed Data ────────────────────────────────
-- Password: Admin@123  (bcrypt hash)
INSERT IGNORE INTO users (full_name, email, password_hash, role, phone, address) VALUES
('Admin User',       'admin@securbank.com',    '$2b$10$8K1p/a0dVSJd.xNj6x1MFeb3r.pT0O5N9z4kXr8fmw9HOJy/LYOHG', 'admin',    '+1-555-0100', '1 Bank Street, New York, NY 10001'),
('Sarah Mitchell',   'manager@securbank.com',  '$2b$10$8K1p/a0dVSJd.xNj6x1MFeb3r.pT0O5N9z4kXr8fmw9HOJy/LYOHG', 'manager',  '+1-555-0101', '2 Finance Ave, New York, NY 10002'),
('James Carter',     'james@example.com',       '$2b$10$8K1p/a0dVSJd.xNj6x1MFeb3r.pT0O5N9z4kXr8fmw9HOJy/LYOHG', 'customer', '+1-555-0102', '123 Oak Lane, Brooklyn, NY 11201'),
('Priya Sharma',     'priya@example.com',       '$2b$10$8K1p/a0dVSJd.xNj6x1MFeb3r.pT0O5N9z4kXr8fmw9HOJy/LYOHG', 'customer', '+1-555-0103', '456 Maple St, Queens, NY 11354'),
('Marcus Johnson',   'marcus@example.com',      '$2b$10$8K1p/a0dVSJd.xNj6x1MFeb3r.pT0O5N9z4kXr8fmw9HOJy/LYOHG', 'customer', '+1-555-0104', '789 Pine Rd, Bronx, NY 10451');

INSERT IGNORE INTO accounts (account_number, user_id, account_type, balance, currency) VALUES
('SCBK0001000003', 3, 'savings',  15000.00, 'USD'),
('SCBK0002000003', 3, 'current',   3500.00, 'USD'),
('SCBK0001000004', 4, 'savings',  28000.00, 'USD'),
('SCBK0001000005', 5, 'savings',   9200.00, 'USD'),
('SCBK0002000005', 5, 'current',   1800.00, 'USD');

INSERT IGNORE INTO transactions (transaction_ref, from_account_id, to_account_id, amount, transaction_type, status, description) VALUES
(UUID(), NULL, 1, 10000.00, 'deposit',    'completed', 'Initial deposit'),
(UUID(), NULL, 2, 3500.00,  'deposit',    'completed', 'Initial deposit'),
(UUID(), 1,    3, 500.00,   'transfer',   'completed', 'Transfer to Priya'),
(UUID(), NULL, 3, 5000.00,  'deposit',    'completed', 'Salary credit'),
(UUID(), 3,    NULL, 200.00,'withdrawal', 'completed', 'ATM withdrawal'),
(UUID(), NULL, 4, 9200.00,  'deposit',    'completed', 'Initial deposit');

INSERT IGNORE INTO loans (user_id, account_id, loan_type, principal, interest_rate, tenure_months, emi_amount, disbursed_on, status) VALUES
(3, 1, 'personal', 50000.00, 9.5,  36, 1594.62, '2024-01-15', 'active'),
(4, 3, 'home',     500000.00, 7.2, 240, 3928.14, '2023-06-01', 'active'),
(5, 4, 'auto',     25000.00, 8.0,  60,  507.25, NULL,          'pending');
