-- Fictional CRM lookups. Never guess that two deals match from their names.
CREATE UNIQUE INDEX opportunity_owner ON opportunities(id, account_id);
CREATE TABLE deal_assets (
    account_id TEXT NOT NULL,
    asset_id TEXT NOT NULL,
    opportunity_id TEXT NOT NULL,
    purpose TEXT NOT NULL CHECK (purpose IN ('Upgrade','Renewal')),
    PRIMARY KEY (asset_id, opportunity_id, purpose),
    FOREIGN KEY (asset_id, account_id) REFERENCES assets(id, account_id),
    FOREIGN KEY (opportunity_id, account_id) REFERENCES opportunities(id, account_id)
);

-- One current renewal work item per agreement.
CREATE TABLE renewal_reviews (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    contract_id TEXT UNIQUE NOT NULL,
    stage TEXT NOT NULL,
    opened_on TEXT NOT NULL,
    FOREIGN KEY (contract_id, account_id) REFERENCES contracts(id, account_id)
);

-- A completed, separately priced service line and its billing review.
-- Only explicitly approved, overdue charges with a recorded exception qualify.
CREATE TABLE service_charges (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    asset_id TEXT NOT NULL,
    description TEXT NOT NULL,
    completed_on TEXT NOT NULL,
    due_on TEXT NOT NULL CHECK (due_on >= completed_on),
    approved_cents INTEGER CHECK (approved_cents > 0),
    billing_state TEXT NOT NULL CHECK (billing_state IN ('Unbilled','Invoiced','Waived','Unknown')),
    checked_on TEXT NOT NULL,
    FOREIGN KEY (asset_id, account_id) REFERENCES assets(id, account_id)
);

INSERT INTO deal_assets VALUES
    ('A-101','AS-103','O-101','Upgrade'),
    ('A-102','AS-201','O-201','Upgrade'),
    ('A-102','AS-202','O-201','Upgrade'),
    ('A-201','AS-401','O-401','Upgrade');
INSERT INTO renewal_reviews VALUES
    ('R-105','A-101','C-105','Budget approval pending','2026-12-17');
INSERT INTO service_charges VALUES
    ('W-201','A-102','AS-201','Approved after-hours camera relocation outside support scope',
     '2026-11-09','2026-12-09',180000,'Unbilled','2026-12-19'),
    ('W-202','A-102','AS-202','Site survey','2026-10-01','2026-10-31',60000,'Invoiced','2026-12-18'),
    ('W-401','A-201','AS-401','Gateway installation','2026-08-01','2026-09-01',850000,'Unbilled','2026-12-19');
