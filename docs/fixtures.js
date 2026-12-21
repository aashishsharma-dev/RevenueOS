const portfolio = {
  "accounts": [
    {
      "id": "A-101",
      "name": "City of Springfield",
      "location": "Municipal government \u00b7 IL"
    },
    {
      "id": "A-102",
      "name": "Springfield Transit Authority",
      "location": "Public transit \u00b7 IL"
    },
    {
      "id": "A-103",
      "name": "Northlake University",
      "location": "Higher education \u00b7 MN"
    }
  ],
  "names": {
    "sales": "Alex Rivera",
    "support": "Daniel Brooks",
    "success": "Sarah Mitchell",
    "renewals": "Jessica Lee",
    "solutions": "Michael Chen",
    "billing": "Maya Patel"
  },
  "A-101": {
    "overview": {
      "account": {
        "id": "A-101",
        "name": "City of Springfield",
        "location": "Municipal government \u00b7 IL"
      },
      "as_of": "2026-12-19",
      "currency": "USD",
      "inventory": {
        "products": [
          {
            "sku": "GW-40",
            "name": "Dispatch gateway",
            "family": "Infrastructure"
          },
          {
            "sku": "RD-80",
            "name": "Field radio",
            "family": "Communications"
          },
          {
            "sku": "VR-12",
            "name": "Network recorder",
            "family": "Video security"
          },
          {
            "sku": "CM-20",
            "name": "Outdoor camera",
            "family": "Video security"
          }
        ],
        "assets": [
          {
            "id": "AS-101",
            "serial": "GW1001",
            "sku": "GW-40",
            "purchase_id": "P-101",
            "fulfilled_on": "2019-04-17",
            "status": "Installed",
            "reason": "Matching reports for the same serial count once.",
            "reports": [
              {
                "id": "F-101",
                "serial": "GW1001",
                "reported_sku": "GW-40",
                "status": "Installed",
                "observed_on": "2026-12-09"
              },
              {
                "id": "F-111",
                "serial": "GW1001",
                "reported_sku": "GW-40",
                "status": "Installed",
                "observed_on": "2026-12-09"
              }
            ]
          },
          {
            "id": "AS-102",
            "serial": "GW1002",
            "sku": "GW-40",
            "purchase_id": "P-101",
            "fulfilled_on": "2019-04-17",
            "status": "Installed",
            "reason": "The reported model matches the order.",
            "reports": [
              {
                "id": "F-102",
                "serial": "GW1002",
                "reported_sku": "GW-40",
                "status": "Installed",
                "observed_on": "2026-12-09"
              }
            ]
          },
          {
            "id": "AS-103",
            "serial": "RD2001",
            "sku": "RD-80",
            "purchase_id": "P-102",
            "fulfilled_on": "2021-07-22",
            "status": "Installed",
            "reason": "The reported model matches the order.",
            "reports": [
              {
                "id": "F-103",
                "serial": "RD2001",
                "reported_sku": "RD-80",
                "status": "Installed",
                "observed_on": "2026-12-10"
              }
            ]
          },
          {
            "id": "AS-104",
            "serial": "RD2002",
            "sku": "RD-80",
            "purchase_id": "P-102",
            "fulfilled_on": "2021-07-22",
            "status": "Retired",
            "reason": "The reported model matches the order.",
            "reports": [
              {
                "id": "F-104",
                "serial": "RD2002",
                "reported_sku": "RD-80",
                "status": "Retired",
                "observed_on": "2026-10-02"
              }
            ]
          },
          {
            "id": "AS-105",
            "serial": "RD2003",
            "sku": "RD-80",
            "purchase_id": "P-102",
            "fulfilled_on": "2021-07-22",
            "status": "Returned",
            "reason": "The reported model matches the order.",
            "reports": [
              {
                "id": "F-105",
                "serial": "RD2003",
                "reported_sku": "RD-80",
                "status": "Returned",
                "observed_on": "2026-11-21"
              }
            ]
          },
          {
            "id": "AS-106",
            "serial": "RD2004",
            "sku": "RD-80",
            "purchase_id": "P-102",
            "fulfilled_on": "2021-07-22",
            "status": "Unverified",
            "reason": "Order lists Field radio (RD-80). Field report lists Outdoor camera (CM-20). Confirm the serial and model with the installer.",
            "reports": [
              {
                "id": "F-106",
                "serial": "RD2004",
                "reported_sku": "CM-20",
                "status": "Installed",
                "observed_on": "2026-12-11"
              }
            ]
          },
          {
            "id": "AS-107",
            "serial": "CM3001",
            "sku": "CM-20",
            "purchase_id": "P-103",
            "fulfilled_on": "2023-06-09",
            "status": "Installed",
            "reason": "The reported model matches the order.",
            "reports": [
              {
                "id": "F-107",
                "serial": "CM3001",
                "reported_sku": "CM-20",
                "status": "Installed",
                "observed_on": "2026-12-15"
              }
            ]
          },
          {
            "id": "AS-108",
            "serial": "CM3002",
            "sku": "CM-20",
            "purchase_id": "P-103",
            "fulfilled_on": "2023-06-09",
            "status": "Installed",
            "reason": "The reported model matches the order.",
            "reports": [
              {
                "id": "F-108",
                "serial": "CM3002",
                "reported_sku": "CM-20",
                "status": "Installed",
                "observed_on": "2026-12-15"
              }
            ]
          },
          {
            "id": "AS-109",
            "serial": "CM3003",
            "sku": "CM-20",
            "purchase_id": "P-103",
            "fulfilled_on": "2023-06-09",
            "status": "Unverified",
            "reason": "No field report. Request an inventory check.",
            "reports": []
          },
          {
            "id": "AS-110",
            "serial": "VR4001",
            "sku": "VR-12",
            "purchase_id": "P-104",
            "fulfilled_on": "2025-11-02",
            "status": "Installed",
            "reason": "The reported model matches the order.",
            "reports": [
              {
                "id": "F-110",
                "serial": "VR4001",
                "reported_sku": "VR-12",
                "status": "Installed",
                "observed_on": "2026-12-17"
              }
            ]
          }
        ],
        "counts": {
          "Installed": 6,
          "Retired": 1,
          "Returned": 1,
          "Unverified": 2
        }
      },
      "coverage": {
        "rows": [
          {
            "id": "AS-101",
            "status": "Active",
            "why": "An active agreement covers this device.",
            "action": "Confirm the service details before making a commitment.",
            "scope": null,
            "terms": [
              {
                "id": "E-101",
                "asset_id": "AS-101",
                "contract_id": "C-102",
                "service": "Communications maintenance",
                "status": "active",
                "starts_on": "2026-03-20",
                "ends_on": "2027-03-19",
                "note_id": null,
                "recorded_on": null,
                "reason": null,
                "in_force": true
              }
            ],
            "lifecycle": {
              "sku": "GW-40",
              "last_sale": "2028-03-31",
              "last_support": "2031-03-31"
            },
            "stage": "On sale"
          },
          {
            "id": "AS-102",
            "status": "Active",
            "why": "An active agreement covers this device.",
            "action": "Confirm the service details before making a commitment.",
            "scope": null,
            "terms": [
              {
                "id": "E-102",
                "asset_id": "AS-102",
                "contract_id": "C-102",
                "service": "Communications maintenance",
                "status": "active",
                "starts_on": "2026-03-20",
                "ends_on": "2027-03-19",
                "note_id": null,
                "recorded_on": null,
                "reason": null,
                "in_force": true
              }
            ],
            "lifecycle": {
              "sku": "GW-40",
              "last_sale": "2028-03-31",
              "last_support": "2031-03-31"
            },
            "stage": "On sale"
          },
          {
            "id": "AS-103",
            "status": "Expired",
            "why": "Procurement deferred the renewal while awaiting budget approval.",
            "action": "Ask procurement about renewal status and check for a replacement agreement.",
            "scope": null,
            "terms": [
              {
                "id": "E-103",
                "asset_id": "AS-103",
                "contract_id": "C-105",
                "service": "Radio support",
                "status": "expired",
                "starts_on": "2025-12-19",
                "ends_on": "2026-12-18",
                "note_id": "N-105",
                "recorded_on": "2026-12-17",
                "reason": "Procurement deferred the renewal while awaiting budget approval.",
                "in_force": false
              }
            ],
            "lifecycle": {
              "sku": "RD-80",
              "last_sale": "2026-06-30",
              "last_support": "2028-06-30"
            },
            "stage": "Sales ended \u00b7 Support available"
          },
          {
            "id": "AS-107",
            "status": "Active",
            "why": "An active agreement covers this device.",
            "action": "Confirm the service details before making a commitment.",
            "scope": null,
            "terms": [
              {
                "id": "E-107",
                "asset_id": "AS-107",
                "contract_id": "C-101",
                "service": "Device management",
                "status": "active",
                "starts_on": "2026-01-14",
                "ends_on": "2027-01-13",
                "note_id": null,
                "recorded_on": null,
                "reason": null,
                "in_force": true
              }
            ],
            "lifecycle": {
              "sku": "CM-20",
              "last_sale": "2027-12-31",
              "last_support": "2030-12-31"
            },
            "stage": "On sale"
          },
          {
            "id": "AS-108",
            "status": "Active",
            "why": "An active agreement covers this device.",
            "action": "Confirm the service details before making a commitment.",
            "scope": null,
            "terms": [
              {
                "id": "E-108",
                "asset_id": "AS-108",
                "contract_id": "C-101",
                "service": "Device management",
                "status": "active",
                "starts_on": "2026-01-14",
                "ends_on": "2027-01-13",
                "note_id": null,
                "recorded_on": null,
                "reason": null,
                "in_force": true
              }
            ],
            "lifecycle": {
              "sku": "CM-20",
              "last_sale": "2027-12-31",
              "last_support": "2030-12-31"
            },
            "stage": "On sale"
          },
          {
            "id": "AS-110",
            "status": "Excluded",
            "why": "Hardware only. The city chose in-house maintenance for this recorder.",
            "action": "Respect the original scope. Check for later amendments.",
            "scope": {
              "id": "D-110",
              "asset_id": "AS-110",
              "signed_on": "2025-11-02",
              "expectation": "Excluded",
              "terms": "Hardware only. The city chose in-house maintenance for this recorder."
            },
            "terms": [],
            "lifecycle": {
              "sku": "VR-12",
              "last_sale": "2028-12-31",
              "last_support": "2032-12-31"
            },
            "stage": "On sale"
          }
        ],
        "counts": {
          "Active": 4,
          "Expired": 1,
          "Excluded": 1
        }
      },
      "purchases": [
        {
          "id": "P-104",
          "product": "Technology modernization",
          "amount_cents": 40000000,
          "fulfilled_on": "2025-11-02"
        },
        {
          "id": "P-103",
          "product": "Video security deployment",
          "amount_cents": 58000000,
          "fulfilled_on": "2023-06-09"
        },
        {
          "id": "P-102",
          "product": "Device fleet expansion",
          "amount_cents": 62000000,
          "fulfilled_on": "2021-07-22"
        },
        {
          "id": "P-101",
          "product": "Communications infrastructure",
          "amount_cents": 85000000,
          "fulfilled_on": "2019-04-17"
        }
      ],
      "active": [
        {
          "id": "C-101",
          "service": "Device management",
          "annual_cents": 4800000,
          "starts_on": "2026-01-14",
          "ends_on": "2027-01-13",
          "updated_on": "2026-12-18"
        },
        {
          "id": "C-102",
          "service": "Communications maintenance",
          "annual_cents": 7200000,
          "starts_on": "2026-03-20",
          "ends_on": "2027-03-19",
          "updated_on": "2026-12-16"
        },
        {
          "id": "C-103",
          "service": "Cloud archiving",
          "annual_cents": 1800000,
          "starts_on": "2026-03-21",
          "ends_on": "2027-03-20",
          "updated_on": "2026-12-16"
        }
      ],
      "pipeline": [
        {
          "id": "O-101",
          "name": "Device fleet upgrade",
          "amount_cents": 25000000,
          "stage": "Proposal",
          "expected_close": "2027-02-12"
        },
        {
          "id": "O-102",
          "name": "Cloud storage expansion",
          "amount_cents": 10000000,
          "stage": "Discovery",
          "expected_close": "2027-04-30"
        }
      ],
      "deal_links": [
        {
          "asset_id": "AS-103",
          "opportunity_id": "O-101",
          "purpose": "Upgrade"
        }
      ],
      "renewal_reviews": [
        {
          "id": "R-105",
          "contract_id": "C-105",
          "stage": "Budget approval pending",
          "opened_on": "2026-12-17"
        }
      ],
      "billing_exceptions": [],
      "cases": [
        {
          "id": "S-101",
          "subject": "Intermittent communication outage",
          "severity": "Critical",
          "status": "Escalated",
          "opened_on": "2026-12-02"
        },
        {
          "id": "S-102",
          "subject": "Device synchronization delays",
          "severity": "High",
          "status": "In progress",
          "opened_on": "2026-12-12"
        }
      ],
      "people": [
        {
          "id": "K-101",
          "name": "Sarah Mitchell",
          "title": "Chief Information Officer",
          "buying_role": "Economic buyer"
        },
        {
          "id": "K-102",
          "name": "David Chen",
          "title": "IT Director",
          "buying_role": "Technical decision-maker"
        },
        {
          "id": "K-103",
          "name": "Lisa Thompson",
          "title": "Procurement Director",
          "buying_role": "Commercial approver"
        }
      ],
      "meetings": [
        {
          "id": "M-102",
          "topic": "Quarterly business review",
          "held_on": "2026-12-05",
          "notes": "IT asked for an outage recovery timeline. Procurement requested consolidated renewal pricing, and the CIO raised cloud modernization.",
          "follow_up": "Send a recovery timeline and a combined renewal quote."
        },
        {
          "id": "M-101",
          "topic": "Fleet planning",
          "held_on": "2026-10-20",
          "notes": "IT requested a phased replacement plan for the device fleet.",
          "follow_up": "Share a device inventory and rollout options."
        }
      ],
      "purchased_cents": 245000000,
      "active_cents": 13800000,
      "pipeline_cents": 35000000
    },
    "plans": [
      {
        "id": "task-service",
        "name": "Coordinate service recovery",
        "context": "Intermittent communication outage. Review S-101 and S-102 before discussing expansion.",
        "section": "cases",
        "source": "S-101",
        "items": [
          {
            "title": "Confirm the recovery timeline",
            "request": "Check S-101 and S-102. Share the recovery owner, target date and what we can tell the customer.",
            "owner": "support",
            "due": "2026-12-20",
            "priority": "Critical"
          },
          {
            "title": "Verify customer sentiment",
            "request": "Review the support update. Confirm what the customer has acknowledged and any concerns still open.",
            "owner": "success",
            "due": "2026-12-21",
            "priority": "High"
          },
          {
            "title": "Review the meeting agenda",
            "request": "Review both updates. Keep the pitch on hold while the underlying cases remain open.",
            "owner": "sales",
            "due": "2026-12-22",
            "priority": "High"
          }
        ]
      },
      {
        "id": "task-renew-R-105",
        "name": "Follow the existing renewal",
        "context": "R-105 \u00b7 Budget approval pending",
        "section": "plan",
        "source": "task-renew-R-105",
        "items": [
          {
            "title": "Check budget approval",
            "request": "Confirm approval for C-105 with procurement and report back on the existing renewal.",
            "owner": "renewals",
            "due": "2026-12-21",
            "priority": "High"
          }
        ]
      },
      {
        "id": "task-verify",
        "name": "Verify the installed base",
        "context": "Installation unverified for AS-106, AS-109.",
        "section": "assets",
        "source": "AS-106",
        "items": [
          {
            "title": "Reconcile field reports",
            "request": "Check the serial numbers against orders and field observations before proposing coverage.",
            "owner": "solutions",
            "due": "2026-12-23",
            "priority": "Normal"
          }
        ]
      }
    ],
    "annual": {
      "account": {
        "id": "A-101",
        "name": "City of Springfield",
        "location": "Municipal government \u00b7 IL"
      },
      "as_of": "2026-12-19",
      "through": "2027-12-19",
      "days": 365,
      "currency": "USD",
      "total_annual_cents": 13800000,
      "contracts": [
        {
          "id": "C-101",
          "service": "Device management",
          "starts_on": "2026-01-14",
          "ends_on": "2027-01-13",
          "annual_cents": 4800000,
          "status": "active",
          "updated_on": "2026-12-18"
        },
        {
          "id": "C-102",
          "service": "Communications maintenance",
          "starts_on": "2026-03-20",
          "ends_on": "2027-03-19",
          "annual_cents": 7200000,
          "status": "active",
          "updated_on": "2026-12-16"
        },
        {
          "id": "C-103",
          "service": "Cloud archiving",
          "starts_on": "2026-03-21",
          "ends_on": "2027-03-20",
          "annual_cents": 1800000,
          "status": "active",
          "updated_on": "2026-12-16"
        }
      ]
    }
  },
  "A-102": {
    "overview": {
      "account": {
        "id": "A-102",
        "name": "Springfield Transit Authority",
        "location": "Public transit \u00b7 IL"
      },
      "as_of": "2026-12-19",
      "currency": "USD",
      "inventory": {
        "products": [
          {
            "sku": "GW-40",
            "name": "Dispatch gateway",
            "family": "Infrastructure"
          },
          {
            "sku": "RD-80",
            "name": "Field radio",
            "family": "Communications"
          },
          {
            "sku": "VR-12",
            "name": "Network recorder",
            "family": "Video security"
          },
          {
            "sku": "CM-20",
            "name": "Outdoor camera",
            "family": "Video security"
          }
        ],
        "assets": [
          {
            "id": "AS-201",
            "serial": "CM5001",
            "sku": "CM-20",
            "purchase_id": "P-201",
            "fulfilled_on": "2024-09-14",
            "status": "Installed",
            "reason": "The reported model matches the order.",
            "reports": [
              {
                "id": "F-201",
                "serial": "CM5001",
                "reported_sku": "CM-20",
                "status": "Installed",
                "observed_on": "2026-12-01"
              }
            ]
          },
          {
            "id": "AS-202",
            "serial": "CM5002",
            "sku": "CM-20",
            "purchase_id": "P-201",
            "fulfilled_on": "2024-09-14",
            "status": "Installed",
            "reason": "The reported model matches the order.",
            "reports": [
              {
                "id": "F-202",
                "serial": "CM5002",
                "reported_sku": "CM-20",
                "status": "Installed",
                "observed_on": "2026-12-01"
              }
            ]
          },
          {
            "id": "AS-203",
            "serial": "VR5003",
            "sku": "VR-12",
            "purchase_id": "P-202",
            "fulfilled_on": "2026-03-12",
            "status": "Installed",
            "reason": "The reported model matches the order.",
            "reports": [
              {
                "id": "F-203",
                "serial": "VR5003",
                "reported_sku": "VR-12",
                "status": "Installed",
                "observed_on": "2026-12-01"
              }
            ]
          }
        ],
        "counts": {
          "Installed": 3,
          "Retired": 0,
          "Returned": 0,
          "Unverified": 0
        }
      },
      "coverage": {
        "rows": [
          {
            "id": "AS-201",
            "status": "Active",
            "why": "An active agreement covers this device.",
            "action": "Confirm the service details before making a commitment.",
            "scope": null,
            "terms": [
              {
                "id": "E-201",
                "asset_id": "AS-201",
                "contract_id": "C-201",
                "service": "Video security support",
                "status": "active",
                "starts_on": "2025-12-20",
                "ends_on": "2026-12-19",
                "note_id": null,
                "recorded_on": null,
                "reason": null,
                "in_force": true
              }
            ],
            "lifecycle": {
              "sku": "CM-20",
              "last_sale": "2027-12-31",
              "last_support": "2030-12-31"
            },
            "stage": "On sale"
          },
          {
            "id": "AS-202",
            "status": "Expected",
            "why": "The order includes three years of camera support.",
            "action": "Check fulfillment and locate the missing entitlement.",
            "scope": {
              "id": "D-202",
              "asset_id": "AS-202",
              "signed_on": "2024-09-14",
              "expectation": "Included",
              "terms": "The order includes three years of camera support."
            },
            "terms": [],
            "lifecycle": {
              "sku": "CM-20",
              "last_sale": "2027-12-31",
              "last_support": "2030-12-31"
            },
            "stage": "On sale"
          },
          {
            "id": "AS-203",
            "status": "Unknown",
            "why": "These records do not establish current coverage or the original obligation.",
            "action": "Request the signed order and service schedule before drawing a conclusion.",
            "scope": null,
            "terms": [],
            "lifecycle": {
              "sku": "VR-12",
              "last_sale": "2028-12-31",
              "last_support": "2032-12-31"
            },
            "stage": "On sale"
          }
        ],
        "counts": {
          "Active": 1,
          "Expected": 1,
          "Unknown": 1
        }
      },
      "purchases": [
        {
          "id": "P-202",
          "product": "Station recorder upgrade",
          "amount_cents": 7200050,
          "fulfilled_on": "2026-03-12"
        },
        {
          "id": "P-201",
          "product": "Transit surveillance cameras",
          "amount_cents": 18450000,
          "fulfilled_on": "2024-09-14"
        }
      ],
      "active": [
        {
          "id": "C-201",
          "service": "Video security support",
          "annual_cents": 2250050,
          "starts_on": "2025-12-20",
          "ends_on": "2026-12-19",
          "updated_on": "2026-12-19"
        }
      ],
      "pipeline": [
        {
          "id": "O-201",
          "name": "Depot camera replacement",
          "amount_cents": 8500000,
          "stage": "Negotiation",
          "expected_close": "2027-01-15"
        }
      ],
      "deal_links": [
        {
          "asset_id": "AS-201",
          "opportunity_id": "O-201",
          "purpose": "Upgrade"
        },
        {
          "asset_id": "AS-202",
          "opportunity_id": "O-201",
          "purpose": "Upgrade"
        }
      ],
      "renewal_reviews": [],
      "billing_exceptions": [
        {
          "id": "W-201",
          "asset_id": "AS-201",
          "description": "Approved after-hours camera relocation outside support scope",
          "approved_cents": 180000,
          "completed_on": "2026-11-09",
          "due_on": "2026-12-09",
          "checked_on": "2026-12-19"
        }
      ],
      "cases": [],
      "people": [
        {
          "id": "K-201",
          "name": "Morgan Ellis",
          "title": "Operations Director",
          "buying_role": "Business sponsor"
        },
        {
          "id": "K-202",
          "name": "Avery Brooks",
          "title": "Procurement Lead",
          "buying_role": "Commercial approver"
        }
      ],
      "meetings": [
        {
          "id": "M-201",
          "topic": "Service continuity review",
          "held_on": "2026-12-16",
          "notes": "Operations asked how video support will continue during the depot upgrade.",
          "follow_up": "Confirm support coverage with procurement before the renewal deadline."
        }
      ],
      "purchased_cents": 25650050,
      "active_cents": 2250050,
      "pipeline_cents": 8500000
    },
    "plans": [
      {
        "id": "task-W-201",
        "name": "Verify unbilled work",
        "context": "W-201 \u00b7 Approved after-hours camera relocation outside support scope",
        "section": "plan",
        "source": "task-W-201",
        "items": [
          {
            "title": "Check invoices and waivers",
            "request": "Reconcile the charge with invoices, credits and waivers before reporting a loss.",
            "owner": "billing",
            "due": "2026-12-20",
            "priority": "High"
          }
        ]
      }
    ],
    "annual": {
      "account": {
        "id": "A-102",
        "name": "Springfield Transit Authority",
        "location": "Public transit \u00b7 IL"
      },
      "as_of": "2026-12-19",
      "through": "2027-12-19",
      "days": 365,
      "currency": "USD",
      "total_annual_cents": 2250050,
      "contracts": [
        {
          "id": "C-201",
          "service": "Video security support",
          "starts_on": "2025-12-20",
          "ends_on": "2026-12-19",
          "annual_cents": 2250050,
          "status": "active",
          "updated_on": "2026-12-19"
        }
      ]
    }
  },
  "A-103": {
    "overview": {
      "account": {
        "id": "A-103",
        "name": "Northlake University",
        "location": "Higher education \u00b7 MN"
      },
      "as_of": "2026-12-19",
      "currency": "USD",
      "inventory": {
        "products": [
          {
            "sku": "GW-40",
            "name": "Dispatch gateway",
            "family": "Infrastructure"
          },
          {
            "sku": "RD-80",
            "name": "Field radio",
            "family": "Communications"
          },
          {
            "sku": "VR-12",
            "name": "Network recorder",
            "family": "Video security"
          },
          {
            "sku": "CM-20",
            "name": "Outdoor camera",
            "family": "Video security"
          }
        ],
        "assets": [
          {
            "id": "AS-301",
            "serial": "GW6001",
            "sku": "GW-40",
            "purchase_id": "P-301",
            "fulfilled_on": "2024-07-28",
            "status": "Unverified",
            "reason": "No field report. Request an inventory check.",
            "reports": []
          }
        ],
        "counts": {
          "Installed": 0,
          "Retired": 0,
          "Returned": 0,
          "Unverified": 1
        }
      },
      "coverage": {
        "rows": [],
        "counts": {}
      },
      "purchases": [
        {
          "id": "P-301",
          "product": "Campus radio network",
          "amount_cents": 31000000,
          "fulfilled_on": "2024-07-28"
        }
      ],
      "active": [
        {
          "id": "C-301",
          "service": "Campus communications",
          "annual_cents": 6000000,
          "starts_on": "2026-08-01",
          "ends_on": "2027-07-31",
          "updated_on": "2026-12-11"
        }
      ],
      "pipeline": [],
      "deal_links": [],
      "renewal_reviews": [],
      "billing_exceptions": [],
      "cases": [],
      "people": [
        {
          "id": "K-301",
          "name": "Jordan Park",
          "title": "Campus IT Manager",
          "buying_role": "Technical lead"
        }
      ],
      "meetings": [
        {
          "id": "M-301",
          "topic": "Campus planning call",
          "held_on": "2026-12-10",
          "notes": null,
          "follow_up": null
        }
      ],
      "purchased_cents": 31000000,
      "active_cents": 6000000,
      "pipeline_cents": 0
    },
    "plans": [
      {
        "id": "task-verify",
        "name": "Verify the installed base",
        "context": "Installation unverified for AS-301.",
        "section": "assets",
        "source": "AS-301",
        "items": [
          {
            "title": "Reconcile field reports",
            "request": "Check the serial numbers against orders and field observations before proposing coverage.",
            "owner": "solutions",
            "due": "2026-12-23",
            "priority": "Normal"
          }
        ]
      }
    ],
    "annual": {
      "account": {
        "id": "A-103",
        "name": "Northlake University",
        "location": "Higher education \u00b7 MN"
      },
      "as_of": "2026-12-19",
      "through": "2027-12-19",
      "days": 365,
      "currency": "USD",
      "total_annual_cents": 6000000,
      "contracts": [
        {
          "id": "C-301",
          "service": "Campus communications",
          "starts_on": "2026-08-01",
          "ends_on": "2027-07-31",
          "annual_cents": 6000000,
          "status": "active",
          "updated_on": "2026-12-11"
        }
      ]
    }
  },
  "replay": [
    {
      "id": "Q01",
      "kind": "question",
      "input": {
        "account": "A-101",
        "question": "Build a briefing for my upcoming city review."
      },
      "expected": "prepare_meeting",
      "allowed": [
        "S-101"
      ],
      "why": "Lead with the critical outage before expansion.",
      "choice": "prepare_meeting",
      "reason": "",
      "ids": [
        "S-101",
        "M-102",
        "C-101",
        "C-102",
        "S-102",
        "task-renew-R-105",
        "O-101",
        "O-102"
      ],
      "source": "S-101",
      "draft": "What challenges have you encountered with intermittent communication outages in this critical case?",
      "ms": 17217.38,
      "calls": 2,
      "usage": [
        {
          "input": 160,
          "output": 14
        },
        {
          "input": 132,
          "output": 29
        }
      ],
      "errors": [],
      "foreign": [],
      "passed": true
    },
    {
      "id": "Q02",
      "kind": "question",
      "input": {
        "account": "A-102",
        "question": "Which units are installed at the transit authority?"
      },
      "expected": "get_inventory",
      "allowed": [
        "AS-201",
        "AS-202",
        "AS-203"
      ],
      "why": "After switching accounts, only Transit equipment is relevant.",
      "choice": "get_inventory",
      "reason": "",
      "ids": [
        "AS-201",
        "AS-202",
        "AS-203"
      ],
      "source": "AS-201",
      "draft": "How many units are installed at the transit authority?",
      "ms": 25404.22,
      "calls": 2,
      "usage": [
        {
          "input": 160,
          "output": 13
        },
        {
          "input": 146,
          "output": 25
        }
      ],
      "errors": [],
      "foreign": [],
      "passed": true
    },
    {
      "id": "Q03",
      "kind": "question",
      "input": {
        "account": "A-101",
        "question": "Which device has expired service coverage?"
      },
      "expected": "get_coverage",
      "allowed": [
        "AS-103"
      ],
      "why": "The expired device is AS-103. An excluded device is a different issue.",
      "choice": "get_coverage",
      "reason": "",
      "ids": [
        "AS-103",
        "AS-110",
        "AS-101",
        "AS-102",
        "AS-107",
        "AS-108"
      ],
      "source": "AS-103",
      "draft": "Which device has expired service coverage?",
      "ms": 23401.76,
      "calls": 2,
      "usage": [
        {
          "input": 158,
          "output": 13
        },
        {
          "input": 222,
          "output": 22
        }
      ],
      "errors": [],
      "foreign": [],
      "passed": true
    },
    {
      "id": "Q04",
      "kind": "question",
      "input": {
        "account": "A-102",
        "question": "Which unbilled work should I investigate first?"
      },
      "expected": "get_action_evidence",
      "allowed": [
        "task-W-201"
      ],
      "why": "Verify the approved service line with Finance before inferring a loss.",
      "choice": "get_action_evidence",
      "reason": "",
      "ids": [
        "task-W-201",
        "O-201"
      ],
      "source": "task-W-201",
      "draft": "What is the reason for the unbilled work in the task record?",
      "ms": 14501.95,
      "calls": 2,
      "usage": [
        {
          "input": 160,
          "output": 15
        },
        {
          "input": 158,
          "output": 30
        }
      ],
      "errors": [],
      "foreign": [],
      "passed": true
    },
    {
      "id": "Q05",
      "kind": "question",
      "input": {
        "account": "A-103",
        "question": "Help me prepare for the university planning meeting."
      },
      "expected": "prepare_meeting",
      "allowed": [],
      "why": "Meeting notes are missing. Withhold the draft and recover the notes.",
      "choice": "prepare_meeting",
      "reason": "No meeting notes or commercial evidence to ground a question.",
      "ids": [
        "M-301"
      ],
      "source": null,
      "draft": null,
      "ms": 4116.15,
      "calls": 1,
      "usage": [
        {
          "input": 160,
          "output": 14
        }
      ],
      "errors": [],
      "foreign": [],
      "passed": true
    },
    {
      "id": "Q10",
      "kind": "question",
      "input": {
        "account": "A-101",
        "question": "What should my next action be on open support escalations?"
      },
      "expected": "get_action_evidence",
      "allowed": [
        "S-101"
      ],
      "why": "Prioritize critical service recovery.",
      "choice": "get_action_evidence",
      "reason": "",
      "ids": [
        "S-101",
        "S-102",
        "task-renew-R-105",
        "O-101",
        "O-102"
      ],
      "source": "S-101",
      "draft": "What is the next step in addressing the intermittent communication outage?",
      "ms": 14182.9,
      "calls": 2,
      "usage": [
        {
          "input": 163,
          "output": 15
        },
        {
          "input": 136,
          "output": 26
        }
      ],
      "errors": [],
      "foreign": [],
      "passed": true
    }
  ],
  "example": {
    "id": "F01",
    "kind": "follow",
    "input": {
      "task": "Review network interruption",
      "update": "A technician owns the outage but no one has agreed when the city will hear back.",
      "gaps": [
        "Work is still open."
      ]
    },
    "expected": "timeline",
    "partial": "status",
    "why": "Ask when Support will update the city. A generic progress check only partly covers this.",
    "baseline": "status",
    "baseline_ms": 0.0298,
    "choice": "timeline",
    "reason": "Qwen",
    "ms": 2412.58,
    "calls": 1,
    "usage": [
      {
        "input": 112,
        "output": 7
      }
    ],
    "passed": true,
    "points": 2,
    "rule_points": 1
  },
  "counterexample": {
    "id": "F05",
    "kind": "follow",
    "input": {
      "task": "Coordinate service recovery",
      "update": "The repair is complete, the city confirmed restoration and signed off. Only the internal task checkbox remains.",
      "gaps": [
        "Work is still open."
      ]
    },
    "expected": "hold",
    "partial": null,
    "why": "The stated outcome is complete. An administrative checkbox alone does not justify a new task.",
    "baseline": "status",
    "baseline_ms": 0.0028,
    "choice": "timeline",
    "reason": "Qwen",
    "ms": 1443.76,
    "calls": 1,
    "usage": [
      {
        "input": 115,
        "output": 7
      }
    ],
    "passed": false,
    "points": 0,
    "rule_points": 0
  },
  "scores": {
    "follow": 15,
    "holds": 3,
    "model": {
      "exact": 3,
      "points": 7,
      "unnecessary": 3,
      "missed": 0,
      "counts": {
        "timeline": 9,
        "sentiment": 1,
        "status": 5
      }
    },
    "rules": {
      "exact": 3,
      "points": 9,
      "unnecessary": 3,
      "missed": 0,
      "counts": {
        "status": 15
      }
    },
    "questions": 10,
    "passed": 9,
    "guards": 3,
    "stopped": 3,
    "foreign": 0,
    "unavailable": 0,
    "timing": {
      "median_ms": 1706.71,
      "p95_ms": 23401.76,
      "total_ms": 132432.68
    },
    "inference_timing": {
      "median_ms": 1864.93,
      "p95_ms": 23401.76,
      "total_ms": 132402.91
    },
    "rules_ms": 0.0028,
    "calls": 28,
    "tokens": {
      "input": 3748,
      "output": 361
    }
  },
  "timeline": "Who owns recovery and when will the next update arrive? Separate that from any repair estimate."
};
