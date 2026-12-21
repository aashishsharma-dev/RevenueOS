-- Hand-authored fictional records, frozen on 19 December 2026.
PRAGMA foreign_keys = ON;
CREATE TABLE accounts (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    location TEXT NOT NULL,
    owner_id TEXT NOT NULL
);
CREATE TABLE contracts (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id),
    service TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('active', 'cancelled', 'expired', 'scheduled')),
    starts_on TEXT NOT NULL,
    ends_on TEXT NOT NULL CHECK(ends_on >= starts_on),
    annual_cents INTEGER NOT NULL CHECK(annual_cents >= 0),
    updated_on TEXT NOT NULL
);
INSERT INTO accounts VALUES
    ('A-101', 'City of Springfield', 'Municipal government · IL', 'seller-1'),
    ('A-102', 'Springfield Transit Authority', 'Public transit · IL', 'seller-1'),
    ('A-103', 'Northlake University', 'Higher education · MN', 'seller-1'),
    ('A-201', 'City of Springfield', 'Municipal government · MO', 'seller-2');
INSERT INTO contracts VALUES
    ('C-101', 'A-101', 'Device management', 'active', '2026-01-14', '2027-01-13', 4800000, '2026-12-18'),
    ('C-102', 'A-101', 'Communications maintenance', 'active', '2026-03-20', '2027-03-19', 7200000, '2026-12-16'),
    ('C-103', 'A-101', 'Cloud archiving', 'active', '2026-03-21', '2027-03-20', 1800000, '2026-12-16'),
    ('C-104', 'A-101', 'Video analytics', 'cancelled', '2026-01-05', '2027-01-04', 3600000, '2026-12-17'),
    ('C-105', 'A-101', 'Radio support', 'expired', '2025-12-19', '2026-12-18', 2400000, '2026-12-18'),
    ('C-106', 'A-101', 'Field training', 'scheduled', '2027-01-01', '2027-02-01', 1200000, '2026-12-18'),
    ('C-201', 'A-102', 'Video security support', 'active', '2025-12-20', '2026-12-19', 2250050, '2026-12-19'),
    ('C-301', 'A-103', 'Campus communications', 'active', '2026-08-01', '2027-07-31', 6000000, '2026-12-11'),
    ('C-401', 'A-201', 'Cloud operations', 'active', '2026-02-01', '2027-01-31', 90000000, '2026-12-18');
