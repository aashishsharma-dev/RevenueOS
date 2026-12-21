-- Small, fictional account histories for the same snapshot as demo.sql.
CREATE TABLE purchases (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id),
    product TEXT NOT NULL,
    fulfilled_on TEXT NOT NULL,
    amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0)
);
CREATE TABLE opportunities (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id),
    name TEXT NOT NULL,
    stage TEXT NOT NULL,
    expected_close TEXT NOT NULL,
    amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
    closed INTEGER NOT NULL CHECK (closed IN (0, 1))
);
CREATE TABLE escalations (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id),
    subject TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('Critical', 'High', 'Medium')),
    status TEXT NOT NULL,
    opened_on TEXT NOT NULL
);
CREATE TABLE contacts (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id),
    name TEXT NOT NULL,
    title TEXT NOT NULL,
    buying_role TEXT NOT NULL
);
CREATE TABLE meetings (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id),
    held_on TEXT NOT NULL,
    topic TEXT NOT NULL,
    notes TEXT,
    follow_up TEXT
);

INSERT INTO purchases VALUES
    ('P-101','A-101','Communications infrastructure','2019-04-17',85000000),
    ('P-102','A-101','Device fleet expansion','2021-07-22',62000000),
    ('P-103','A-101','Video security deployment','2023-06-09',58000000),
    ('P-104','A-101','Technology modernization','2025-11-02',40000000),
    ('P-201','A-102','Transit surveillance cameras','2024-09-14',18450000),
    ('P-202','A-102','Station recorder upgrade','2026-03-12',7200050),
    ('P-301','A-103','Campus radio network','2024-07-28',31000000),
    ('P-401','A-201','Regional cloud platform','2025-01-12',95000000);
INSERT INTO opportunities VALUES
    ('O-101','A-101','Device fleet upgrade','Proposal','2027-02-12',25000000,0),
    ('O-102','A-101','Cloud storage expansion','Discovery','2027-04-30',10000000,0),
    ('O-103','A-101','Technology modernization','Closed won','2025-10-05',40000000,1),
    ('O-201','A-102','Depot camera replacement','Negotiation','2027-01-15',8500000,0),
    ('O-401','A-201','Regional expansion','Proposal','2027-02-15',30000000,0);
INSERT INTO escalations VALUES
    ('S-101','A-101','Intermittent communication outage','Critical','Escalated','2026-12-02'),
    ('S-102','A-101','Device synchronization delays','High','In progress','2026-12-12'),
    ('S-201','A-102','Camera calibration','Medium','Resolved','2026-11-02'),
    ('S-401','A-201','Regional outage','Critical','Escalated','2026-12-01');
INSERT INTO contacts VALUES
    ('K-101','A-101','Sarah Mitchell','Chief Information Officer','Economic buyer'),
    ('K-102','A-101','David Chen','IT Director','Technical decision-maker'),
    ('K-103','A-101','Lisa Thompson','Procurement Director','Commercial approver'),
    ('K-201','A-102','Morgan Ellis','Operations Director','Business sponsor'),
    ('K-202','A-102','Avery Brooks','Procurement Lead','Commercial approver'),
    ('K-301','A-103','Jordan Park','Campus IT Manager','Technical lead'),
    ('K-401','A-201','Robin Fields','Regional Director','Economic buyer');
INSERT INTO meetings VALUES
    ('M-101','A-101','2026-10-20','Fleet planning','IT requested a phased replacement plan for the device fleet.','Share a device inventory and rollout options.'),
    ('M-102','A-101','2026-12-05','Quarterly business review','IT asked for an outage recovery timeline. Procurement requested consolidated renewal pricing, and the CIO raised cloud modernization.','Send a recovery timeline and a combined renewal quote.'),
    ('M-201','A-102','2026-12-16','Service continuity review','Operations asked how video support will continue during the depot upgrade.','Confirm support coverage with procurement before the renewal deadline.'),
    ('M-301','A-103','2026-12-10','Campus planning call',NULL,NULL),
    ('M-401','A-201','2026-12-03','Regional planning','Discussed regional requirements.',NULL);
