
import { ZakatMethodologyConfig } from "@zakatflow/core";

export const ZMCS_TEMPLATE: ZakatMethodologyConfig = {
    "meta": {
        "id": "zmcs-template",
        "name": "ZMCS Template",
        "version": "1.0.0",
        "zmcs_version": "1.1.0",
        "author": "ZakatFlow",
        "description": "Template configuration for Zakat Methodology Configuration Standard (ZMCS). customize this file to define your own Zakat calculation methodology.",
        "ui_label": "Custom Methodology",
        "scholar_url": "https://zakatflow.org",
        "reference": {
            "authority": "You (The Author)",
            "url": ""
        },
        "tier": "community",
        "tooltip": "Template configuration for Zakat Methodology. Customize to define your own rules."
    },
    "thresholds": {
        "nisab": {
            "default_standard": "silver",
            "gold_grams": 85,
            "silver_grams": 595,
            "description": "Uses silver standard (lower threshold) as the safer option for ensuring Zakat obligations are met.",
            "tooltip": "Define Nisab (minimum wealth) and Zakat rates."
        },
        "zakat_rate": {
            "lunar": 0.025,
            "solar": 0.02577,
            "description": "Standard 2.5% lunar rate. Solar rate adjusted for 365-day year.",
            "tooltip": "Standard 2.5% lunar rate. Solar rate adjusted for 365-day year."
        }
    },
    "assets": {
        "cash": {
            "zakatable": true,
            "rate": 1,
            "description": "All liquid cash holdings are fully zakatable.",
            "scholarly_basis": "Unanimous scholarly consensus.",
            "tooltip": "All liquid cash holdings are generally zakatable."
        },
        "precious_metals": {
            "investment_gold_rate": 1,
            "investment_silver_rate": 1,
            "jewelry": {
                "zakatable": true,
                "rate": 1,
                "conditions": [],
                "description": "All gold and silver jewelry is zakatable regardless of personal use.",
                "scholarly_basis": "Precautionary position: gold and silver are monetary by nature."
            },
            "description": "Investment metals are universally zakatable.",
            "tooltip": "Gold and silver holdings."
        },
        "crypto": {
            "currency_rate": 1,
            "trading_rate": 1,
            "liquidity_pool_rate": 1,
            "staking": {
                "principal_rate": 1,
                "rewards_rate": 1,
                "vested_only": true
            },
            "description": "Cryptocurrency is treated as equivalent to gold/silver.",
            "scholarly_basis": "Analogy to gold/silver currency.",
            "tooltip": "Cryptocurrency holdings."
        },
        "investments": {
            "active_trading_rate": 1,
            "passive_investments": {
                "rate": 0.3,
                "treatment": "underlying_assets",
                "description": "30% proxy rule for underlying zakatable assets.",
                "scholarly_basis": "Based on AAOIFI Shariah Standard No. 35."
            },
            "reits_rate": 0.3,
            "dividends": {
                "zakatable": true,
                "deduct_purification": true,
                "description": "Dividend income is zakatable after purification."
            },
            "description": "Active trading: full value. Passive: 30% proxy.",
            "tooltip": "Stocks, funds, and other investments."
        },
        "retirement": {
            "zakatability": "conditional_age",
            "exemption_age": 59.5,
            "post_threshold_method": "proxy_rate",
            "post_threshold_rate": 0.3,
            "first_access_method": "net_of_tax",
            "pension_vested_rate": 1,
            "penalty_rate": 0.1,
            "tax_rate_source": "user_input",
            "roth_contributions_rate": 0.3,
            "roth_earnings_follow_traditional": true,
            "distributions_always_zakatable": true,
            "description": "Exempt until access/retirement age (Māl ḍimār).",
            "scholarly_basis": "Lack of complete ownership (milk tām) until access.",
            "tooltip": "Retirement accounts (401k, IRA, etc)."
        },
        "real_estate": {
            "primary_residence": {
                "zakatable": false,
                "description": "Personal home is exempt."
            },
            "rental_property": {
                "zakatable": false,
                "income_zakatable": true,
                "description": "Property value exempt. Net rental income zakatable."
            },
            "for_sale": {
                "zakatable": true,
                "rate": 1,
                "description": "Property listed for sale is trade goods."
            },
            "land_banking": {
                "zakatable": true,
                "rate": 1,
                "description": "Undeveloped land held for appreciation is zakatable."
            },
            "description": "Personal property exempt. Trade property zakatable.",
            "tooltip": "Real estate properties (personal, rental, trade)."
        },
        "business": {
            "cash_receivables_rate": 1,
            "inventory_rate": 1,
            "fixed_assets_rate": 0,
            "description": "Zakat on liquid assets and inventory. Fixed assets exempt.",
            "scholarly_basis": "Trade goods and liquid assets are zakatable.",
            "tooltip": "Business assets and inventory."
        },
        "debts_owed_to_user": {
            "good_debt_rate": 1,
            "bad_debt_rate": 0,
            "bad_debt_on_recovery": true,
            "description": "Good debts zakatable. Bad debts zakatable on recovery.",
            "scholarly_basis": "Based on likelihood of recovery.",
            "tooltip": "Debts owed to you by others."
        },
        "trusts": {
            "revocable_rate": 1,
            "irrevocable_rate": 1,
            "description": "Trusts are look-through entities.",
            "tooltip": "Trusts are look-through entities."
        }
    },
    "liabilities": {
        "method": "12_month_rule",
        "commercial_debt": "fully_deductible",
        "personal_debt": {
            "deductible": true,
            "types": {
                "housing": "12_months",
                "student_loans": "current_due",
                "credit_cards": "full",
                "living_expenses": "12_months",
                "insurance": "current_due",
                "unpaid_bills": "full",
                "taxes": "full"
            },
            "description": "Deduct debts due within the coming year (12-month rule).",
            "scholarly_basis": "Maliki position on debt deduction."
        },
        "description": "Debts due within 12 months are deductible.",
        "tooltip": "Debts you owe that may reduce your zakatable wealth."
    }
};
