-- Product milestones apply to the model. The customer's contract has its own dates.
CREATE TABLE lifecycle (
    sku TEXT PRIMARY KEY REFERENCES products(sku),
    last_sale TEXT NOT NULL,
    last_support TEXT NOT NULL CHECK (last_support >= last_sale)
);

-- Each entitlement connects one asset and one contract on the SAME account.
-- This demo gives each linked asset the full term of the agreement.
CREATE UNIQUE INDEX asset_owner ON assets(id, account_id);
CREATE UNIQUE INDEX contract_owner ON contracts(id, account_id);
CREATE TABLE entitlements (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    asset_id TEXT NOT NULL,
    contract_id TEXT NOT NULL,
    UNIQUE (asset_id, contract_id),
    FOREIGN KEY (asset_id, account_id) REFERENCES assets(id, account_id),
    FOREIGN KEY (contract_id, account_id) REFERENCES contracts(id, account_id)
);

-- One original signed order decision per serialized unit, if available.
CREATE TABLE order_scope (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    asset_id TEXT NOT NULL UNIQUE,
    signed_on TEXT NOT NULL,
    expectation TEXT NOT NULL CHECK (expectation IN ('Included', 'Excluded')),
    terms TEXT NOT NULL,
    FOREIGN KEY (asset_id, account_id) REFERENCES assets(id, account_id)
);

-- A term end alone cannot explain the business decision.
CREATE TABLE renewal_notes (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    contract_id TEXT NOT NULL UNIQUE,
    recorded_on TEXT NOT NULL,
    reason TEXT NOT NULL,
    FOREIGN KEY (contract_id, account_id) REFERENCES contracts(id, account_id)
);

INSERT INTO lifecycle VALUES
    ('GW-40','2028-03-31','2031-03-31'),
    ('RD-80','2026-06-30','2028-06-30'),
    ('CM-20','2027-12-31','2030-12-31'),
    ('VR-12','2028-12-31','2032-12-31');

INSERT INTO entitlements VALUES
    ('E-101','A-101','AS-101','C-102'),
    ('E-102','A-101','AS-102','C-102'),
    ('E-103','A-101','AS-103','C-105'),
    ('E-107','A-101','AS-107','C-101'),
    ('E-108','A-101','AS-108','C-101'),
    ('E-201','A-102','AS-201','C-201'),
    ('E-401','A-201','AS-401','C-401');

INSERT INTO renewal_notes VALUES
    ('N-105','A-101','C-105','2026-12-17',
     'Procurement deferred the renewal while awaiting budget approval.');

INSERT INTO order_scope VALUES
    ('D-110','A-101','AS-110','2025-11-02','Excluded',
     'Hardware only. The city chose in-house maintenance for this recorder.'),
    ('D-202','A-102','AS-202','2024-09-14','Included',
     'The order includes three years of camera support.');
