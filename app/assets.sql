-- 1. Product2 analogy: one definition per model, shared by many customers.
CREATE TABLE products (
    sku TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    family TEXT NOT NULL
);

-- 2. Asset analogy: one serialized unit from a fulfilled order.
-- The pair of order and account IDs must point to the SAME purchase.
CREATE UNIQUE INDEX purchase_owner ON purchases(id, account_id);
CREATE TABLE assets (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id),
    purchase_id TEXT NOT NULL,
    sku TEXT NOT NULL REFERENCES products(sku),
    serial TEXT NOT NULL,
    UNIQUE (account_id, serial),
    FOREIGN KEY (purchase_id, account_id) REFERENCES purchases(id, account_id)
);

-- 3. A related field report can disagree with the shipped SKU.
-- Several reports for a serial still describe just one asset.
CREATE TABLE asset_reports (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    serial TEXT NOT NULL,
    reported_sku TEXT NOT NULL REFERENCES products(sku),
    status TEXT NOT NULL CHECK (status IN ('Installed', 'Retired', 'Returned')),
    observed_on TEXT NOT NULL,
    FOREIGN KEY (account_id, serial) REFERENCES assets(account_id, serial)
);

INSERT INTO products VALUES
    ('GW-40', 'Dispatch gateway', 'Infrastructure'),
    ('RD-80', 'Field radio', 'Communications'),
    ('CM-20', 'Outdoor camera', 'Video security'),
    ('VR-12', 'Network recorder', 'Video security');

-- This is the serialized subset of the project orders, not a price breakdown.
INSERT INTO assets VALUES
    ('AS-101','A-101','P-101','GW-40','GW1001'),
    ('AS-102','A-101','P-101','GW-40','GW1002'),
    ('AS-103','A-101','P-102','RD-80','RD2001'),
    ('AS-104','A-101','P-102','RD-80','RD2002'),
    ('AS-105','A-101','P-102','RD-80','RD2003'),
    ('AS-106','A-101','P-102','RD-80','RD2004'),
    ('AS-107','A-101','P-103','CM-20','CM3001'),
    ('AS-108','A-101','P-103','CM-20','CM3002'),
    ('AS-109','A-101','P-103','CM-20','CM3003'),
    ('AS-110','A-101','P-104','VR-12','VR4001'),
    ('AS-201','A-102','P-201','CM-20','CM5001'),
    ('AS-202','A-102','P-201','CM-20','CM5002'),
    ('AS-203','A-102','P-202','VR-12','VR5003'),
    ('AS-301','A-103','P-301','GW-40','GW6001'),
    ('AS-401','A-201','P-401','GW-40','GW7001');

INSERT INTO asset_reports VALUES
    ('F-101','A-101','GW1001','GW-40','Installed','2026-12-09'),
    ('F-102','A-101','GW1002','GW-40','Installed','2026-12-09'),
    ('F-103','A-101','RD2001','RD-80','Installed','2026-12-10'),
    ('F-104','A-101','RD2002','RD-80','Retired','2026-10-02'),
    ('F-105','A-101','RD2003','RD-80','Returned','2026-11-21'),
    -- Conflict: the order lists a radio, the installer recorded a camera.
    ('F-106','A-101','RD2004','CM-20','Installed','2026-12-11'),
    ('F-107','A-101','CM3001','CM-20','Installed','2026-12-15'),
    ('F-108','A-101','CM3002','CM-20','Installed','2026-12-15'),
    -- CM3003 has no report. GW1001 was reported twice.
    ('F-110','A-101','VR4001','VR-12','Installed','2026-12-17'),
    ('F-111','A-101','GW1001','GW-40','Installed','2026-12-09'),
    ('F-201','A-102','CM5001','CM-20','Installed','2026-12-01'),
    ('F-202','A-102','CM5002','CM-20','Installed','2026-12-01'),
    ('F-203','A-102','VR5003','VR-12','Installed','2026-12-01'),
    ('F-401','A-201','GW7001','GW-40','Installed','2026-12-01');
