# The Jurisprudence of Zakat

> **Background to the rules**
> This document explains the scholarship behind ZakatFlow's methodologies. The rules themselves are in the [preset files](../../../packages/core/src/config/methods/), and the [Methodology page](https://zakatflow.org/methodology) shows them with their reasons and sources. If this document and a preset differ, the preset is what the calculator uses.
>
> ZakatFlow gives calculations based on published scholarship, not fatwas. Where it says "ZakatFlow's reading", no published source settles the rule. Please ask a scholar you trust about your own case.

---

## 1. Introduction

Zakat is an act of worship with fixed rules. Voluntary charity (Sadaqah) has no set amount or time. Zakat has:

- **A minimum (Nisab)**: Below it, no Zakat is due
- **A year (Hawl)**: Zakat is due once in each lunar year
- **Recipients (Asnaf)**: Eight categories of people who can receive it

This document compares the rulings of the four Sunni schools, starting from their classical texts:

| School | Primary Text | Author | Era |
|--------|-------------|--------|-----|
| **Hanafi** | Al-Hidayah | Al-Marghinani | d. 1197 CE |
| **Maliki** | Mukhtasar Khalil | Khalil ibn Ishaq | d. 1374 CE |
| **Shafi'i** | Al-Majmu' | Al-Nawawi | d. 1277 CE |
| **Hanbali** | Al-Mughni | Ibn Qudamah | d. 1223 CE |

---

## 2. The Hanafi School: Rationalism and Commercial Pragmatism

### 2.1 Historical Context
Originating in Kufa, Iraq—a bustling cosmopolitan trade center—the Hanafi school is characterized by *Ahl al-Ra'y* (proponents of reasoned opinion) and pragmatic commercial law.

### 2.2 Debt Deduction (Core Doctrine)

> **Hanafi Position**: *Dayn yamna' wujub al-Zakat* — Debt prevents the obligation of Zakat.

**Reasoning (Al-Hidayah)**:
- Zakat is due on "surplus" wealth (*Fadl*)
- A debtor's ownership is "defective" (*Mulk Naqis*) because creditor rights are attached
- Only debts demanded by humans prevent Zakat (not debts to God like expiations)
- So Zakat falls on **net wealth**, not on everything a person holds

**Modern Application: The 12-Month Rule**
- Classical application would exempt millionaires with large mortgages
- **AAOIFI and Mufti Taqi Usmani** introduced restriction: only deduct payments due within the coming **lunar year**
- Harmonizes classical principle with modern amortized debt

**Living Expenses: Not Deducted**
- Future living costs are not yet a debt. What is left when the year ends counts, even if you plan to spend it later ([*Radd al-Muhtar* 2/262](https://shamela.ws/book/21613/918), [Mufti Ebrahim Desai](https://islamqa.org/hanafi/askimam/11164/how-much-zakat-should-i-pay-on-cash-before-i-was-a-muslim-if-cash-is-intended-for-future-use-do-i-still-have-to-pay-zakat-on-that-cash-2/))
- SeekersGuidance (Ustadh Tabraze Azam) differs: known upcoming expenses may be deducted [for the next month, "yet not beyond that"](https://seekersguidance.org/answers/hanafi-fiqh/to-what-extent-can-i-deduct-my-upcoming-expenses-before-paying-my-zakat/)
- ZakatFlow's Hanafi method deducts only bills that are already due

**Gold on Its Own**: If gold is all the wealth that a person has, the gold Nisab (87.48g) applies. With any cash, silver or other Zakatable wealth, the silver Nisab (612.36g) applies ([Darul Uloom Deoband #41452](https://darulifta-deoband.com/home/en/zakat-charity/41452), *Radd al-Muhtar* 2/295-303).

### 2.3 Hawl Continuity

> **Hanafi Position**: Nisab at **Start & End only** (dips ignored)

**Rationale**: Simplified accounting for pre-modern merchants lacking sophisticated ledgers.

> [!NOTE]
> **Shafi'i, Maliki, Hanbali** require **continuous** Nisab possession. Any dip below threshold during the year breaks the Hawl. For trade goods, the Malikis and most Shafi'is look only at the end of the year ([Dorar](https://dorar.net/feqhia/2178), citing *Al-Dhakhira* 3/24 and *Al-Majmu'* 6/55).

> [!IMPORTANT]
> **ZakatFlow Implementation**: Full Hawl tracking requires connected accounts via Plaid for complete asset visibility. Without this, users should manually verify their Nisab status using their own records.

### 2.4 Jewelry

> **Hanafi Position**: Gold/silver jewelry is **zakatable** regardless of use (adornment or storage).

**Evidence**: The hadith of the woman whose daughter wore two gold bangles ([Sunan Abu Dawud 1563](https://sunnah.com/abudawud:1563)). *Tabyin al-Haqa'iq* 1/277 and *Fath al-Qadir* 2/215, as cited by [Dorar](https://dorar.net/feqhia/2134).

**Sociological Factor**: In Iraqi commercial centers, gold was a primary store of value. Counting the metal, whatever its form, leaves no room to hoard it.

---

## 3. The Maliki School: The Practice of Medina and Economic Velocity

### 3.1 The Mudir vs. Muhtakir Distinction

This is **unique to the Maliki school** and addresses the concept of "velocity of money."

| Type | Definition | Ruling | Modern Parallel |
|------|------------|--------|-----------------|
| **Mudir** (Active Trader) | Buys and sells continuously at market prices; high inventory turnover | Annual valuation of entire inventory, cash, receivables | Day trader, retailer |
| **Muhtakir** (Speculator) | Holds goods waiting for price appreciation; may hold for years | Zakat **only upon sale**, for **one year only** | Real estate investor, startup founder with illiquid equity |

**Economic Logic**:
- Muhtakir may have no cash to pay annual Zakat on paper gains
- Paying once it is sold means that nobody has to sell in distress

**In ZakatFlow**: The Maliki preset leaves out long-term shares and land kept for its price to rise. What they are sold for counts as cash. Egypt's Dar al-Ifta applies the rule to [shares](https://www.dar-alifta.org/ar/fatwa/details/17585) and to [property](https://www.dar-alifta.org/ar/fatwa/details/12697). Shares that are traded, crypto and goods for sale count in full every year.

### 3.2 Debt Deduction

> **Maliki Position**: Debt deductible from **monetary assets** (gold, silver, trade goods) but NOT from agricultural produce or livestock.

**Crucial Condition**: Debt can only be deducted if the debtor has **no other fixed assets** (house, furniture) to cover it. A wealthy person can then not use a debt to avoid Zakat.

**Sources**: Imam Malik in the [Muwatta, book 17](https://barakah.life/hadith/muwatta/17): someone whose goods cover the debt pays Zakat on their cash. [Islamweb fatwa 493495](https://www.islamweb.net/en/fatwa/493495/how-to-calculate-zakat-on-trade-goods-taking-into-account-debts-and-high-profit-items) gives the same rule for exempt property beyond one's needs.

**In ZakatFlow**: The calculator asks people to set such property against their debts first, and to enter only what is left. Of a long loan, it deducts the next 12 months of payments. That limit is ZakatFlow's reading. How much of a long loan to deduct is an open question that we want to ask a Maliki scholar ([#364](https://github.com/naheed/zakah/issues/364)). The school counts a debt whether it is due now or later (*Minah al-Jalil* 2/45, as cited by [Dar al-Ifta](https://www.dar-alifta.org/ar/fatwa/details/15928)).

### 3.3 Jewelry

> **Maliki Position**: Permissible jewelry for personal adornment is **exempt**.

**Source**: *Al-Muwatta'*, [book 17, no. 11](https://sunnah.com/malik/17), and *Al-Mudawwana* 1/305, as cited by [Dorar](https://dorar.net/feqhia/2134).

---

## 4. The Shafi'i School: Systematic Theology and Absolute Liability

### 4.1 Debt Deduction (Most Rigorous Position)

> **Shafi'i Position**: **Debt does NOT prevent Zakat liability.**

**Source**: *Tuhfat al-Muhtaj* 3/337, as cited by [Egypt's Dar al-Ifta](https://www.dar-alifta.org/ar/fatwa/details/15928).

**Ruling**: A person with $10,000 cash and $20,000 debt is still liable for Zakat on the $10,000.

**Juristic Reasoning (Al-Nawawi)**:
1. **Attachment to Asset**: Zakat is a right of the poor attached to the specific material asset (*Ayn*), not a liability on the person's conscience (*Dhimmah*)
2. **Separation of Liabilities**: Debt to humans and Zakat to God are separate; one does not cancel the other
3. **Social Priority**: Ensures consistent flow of funds to the poor

### 4.2 Hawl Continuity

> **Shafi'i Position**: **Strict continuity required.** If wealth dips below Nisab at any moment during the year, the Hawl is broken and restarts.

### 4.3 Jewelry

> **Shafi'i Position**: Permissible jewelry (*Huli Mubah*) for personal use is **exempt**.

**Source**: *Al-Majmu'* 6/35, as cited by [Dorar](https://dorar.net/feqhia/2134).

**Conditions**: Must be for adornment, not extravagant (*Israf*), and not hoarded as bullion.

---

## 5. The Hanbali School: Traditionalism and Comparative Synthesis

### 5.1 Debt Deduction

> **Hanbali Position**: Aligns with Hanafi — Debt prevents Zakat.

**Evidence (Ibn Qudamah)**: Cites Uthman ibn Affan: "This is the month of your Zakat. Whoever has a debt should pay it, so that you give Zakat on your [remaining] wealth."

**Long-term loans**: The school does not separate deferred debt from debt due now ([Al-Mustaw'ib 3/197, cited by Alukah](https://www.alukah.net/sharia/0/70375/)). Limiting the deduction to the coming year is a contemporary view. Al-Ghufaili, *Nawazil al-Zakat*, pp. 72-75, deducts the yearly installment and not the later ones ([summary](https://saaid.org/twitter/205.htm)). ZakatFlow's Hanbali method follows it.

**Living expenses**: These are not a debt, and money saved for later needs counts ([Ibn Baz](https://islamqa.info/en/answers/93251)). ZakatFlow's Hanbali method doesn't deduct them.

### 5.2 Fi Sabil Allah (In the Cause of God)

Ibn Qudamah restricts this **strictly to Jihad** (defense/military) and support of warriors without state stipend. Explicitly argues against using Zakat for Hajj.

**Modern Debate**: Some scholars extend to Da'wah (propagation); traditionalists maintain the classical restriction.

### 5.3 Trade Goods and Intention

Heavy emphasis on **Niyyah (Intention)**. An asset is only zakatable as trade goods if there is specific, continuous intent to sell for profit. Changing intent to personal use immediately cuts the Hawl.

---

## 6. Comparative Analysis

### 6.1 Ontology of Wealth

| Model | Schools | Idea |
|-------|---------|------|
| **Net wealth** | Hanafi, Hanbali | Zakat is due on what is left after debts |
| **All wealth held** | Shafi'i | Zakat purifies the wealth itself, and is a right of the poor in it |
| **Turnover** | Maliki | Goods that sell quickly count every year. Goods held for a price rise count once, when sold |

### 6.2 Comparative Matrix

| Feature | Hanafi | Maliki | Shafi'i | Hanbali |
|---------|--------|--------|---------|---------|
| **Debt Deduction** | Yes (General) | Partial (if no other assets) | No | Yes (General) |
| **Trade Goods Valuation** | Year-end (Start & End) | Mudir: Annual / Muhtakir: Upon sale | Year-end | Year-end |
| **Hawl Continuity** | Start & End only | Continuous | Continuous | Continuous |
| **Jewelry** | **Zakatable** | Exempt | Exempt | Exempt |
| **Zakat on Loans (Creditor)** | Pay when received for all years | [One year only upon receipt](https://islamqa.info/ar/125854) | Pay annually | Pay annually |
| **Bad debt, once repaid** | Zakat from the day it is received | One year only | [Every past year](https://seekersguidance.org/answers/shafii-fiqh/is-zakat-obligatory-on-debts-that-are-not-expected-to-be-repaid/), each on [what is left after the Zakat of the year before](https://islamqa.org/shafii/qibla-shafii/33536/on-repaid-debt-am-i-obliged-to-pay-zakat-on-it-how-do-i-calculate-the-amount/) | Every past year, which Al-Mardawi's *Al-Insaf* calls the correct view of the school ([Al-Zawa'id, p. 209](https://shamela.ws/book/808/213)). Ibn Taymiyyah chose the other view, that nothing is due. Some modern scholars, such as Ibn 'Uthaymin, count [one year](https://islamqa.info/en/answers/125854) |

### 6.3 The "Debt Shield" Problem

**Classical Context**: Debt was typically a sign of distress.
**Modern Context**: Debt is a leverage tool used by the wealthy (mortgages, business loans).

**The Loophole**: Strict classical Hanafi/Hanbali allows a millionaire to deduct $5M mortgage from $1M savings = no Zakat.

**Modern Corrections**:
- AAOIFI: Hybrid model restricting debt deduction
- Modern Hanafi: 12-month rule
- Dr. Al-Qaradawi: he prefers [no difference](https://fiqh.islamonline.net/ضوابط-خصم-الدين-من-الزكاة/) between a debt due now and a deferred one. ZakatFlow applies the 12-month limit to his method as its own reading
- Maliki condition: Debt covered by fixed assets first

---

### 6.4 Nisab in Each Methodology

| Methodology | Default Nisab | Nisab during the year |
|-------------|---------------|-----------------------|
| Hanafi | 612.36g of silver; 87.48g of gold if gold is all the wealth | At the start and the end |
| Imam Tahir Anwar | 612.36g of silver (ZakatFlow's reading) | At the start and the end |
| UK, based on NZF's published guidance | 612.36g of silver; 87.48g of gold if gold is all the wealth ([NZF](https://nzf.org.uk/nisab/)) | No rule stated |
| Sheikh Joe Bradford | 595g of silver ([source](https://joebradford.substack.com/p/nisab-the-minimum-wealth-threshold)) | All year |
| Hanbali | 595g of silver, the lower of the two ([IslamQA 370380](https://islamqa.info/en/answers/370380)) | All year |
| AMJA | 85g of gold ([fatwa 79050](https://www.amjaonline.org/fatwa/en/79050/how-much-is-the-nisab-for-zakat-now)) | All year |
| Dr. Al-Qaradawi | 85g of gold, because silver lost its value ([*Fiqh al-Zakah*, Vol. 1, ch. 3](https://monzer.kahf.com/books/english/fiqhalzakah_vol1.pdf)) | All year |
| Shafi'i, Maliki | 85g of gold | All year |

---

## 7. Contemporary Applications

### 7.1 Modern Mortgages

**The Problem**: Deducting a 30-year liability in one Zakat year destroys the Zakat base.

**The Fatwa (Mufti Taqi Usmani)**: Distinguish "immediate demands" from "deferred liabilities." Only deduct principal + interest payments due within the upcoming **lunar year**.

### 7.2 AAOIFI Shari'ah Standard No. 35

- Accepts corporate entity as having distinct financial personality liable for Zakat
- Focus on **Net Current Assets**
- Deducts current liabilities (due within financial period)
- Restricts deduction of long-term equity/financing

### 7.3 Zakat on Shares and Investments

| Investor Type | Treatment | Parallel |
|---------------|-----------|----------|
| **Day Trader** | Mudir — pay Zakat on market value annually | Trade goods |
| **Long-term Investor** | Pay on zakatable assets of company (cash, inventory) proportional to shares, or dividends only | Passive ownership |

### 7.4 Forgiving Debt as Zakat

See [section 8.2](#82-forgiving-debt-as-zakat).

---

## 7.5 Modern Retirement Instruments (401k, IRA, 403b, Pension)

### The Scholarly Debate

Retirement accounts present a novel challenge: they represent wealth that is technically owned but practically inaccessible without significant legal and financial barriers. The nine methodologies use four rules for them, set in the ZMCS `retirement.zakatability` field: the net accessible value, the full balance, an exemption by age, and a share by type of fund.

### 7.5.1 Sheikh Joe Bradford — Conditional Age Exemption

> **Position**: Traditional 401(k)/IRA assets are **exempt** from Zakat for account holders under age 59½. In the first year of penalty-free access, Zakat is due **once on the full balance after income tax**. In later years, a **30% proxy rate** applies on market value.

**ZMCS Config**: `zakatability: 'conditional_age'`, `post_threshold_method: 'proxy_rate'`, `post_threshold_rate: 0.30`, `first_access_method: 'net_of_tax'`. The ages (59½, and 55 after leaving an employer) are US law, from `countries/us.json`

**Leaving an employer at 55 or later**: that employer's 401(k) or 403(b) is then penalty-free, so it counts from that point. Sheikh Joe Bradford names "separation from service after 55" as a qualifying event ([Zakat on your 401(k)](https://joebradford.substack.com/p/zakat-on-your-401k), February 17, 2026). US law gives this exception to employer plans, [not to IRAs](https://www.irs.gov/taxtopics/tc558). Methods that deduct the penalty stop deducting it for the same plan.

**Scholarly Basis (Sheikh Joe Bradford, "Simple Zakat Guide")**:

The argument rests on two classical principles:

1. **Lack of Milk Tām (Complete Ownership)**
   - The 10% early withdrawal penalty + income taxes (often 30-40% total) means the owner lacks full disposal rights
   - A substantial portion is "owned" by the government

2. **Māl Ḍimār (Inaccessible Wealth)**
   - Classical jurists exempted wealth in the possession of an uncertain debtor
   - The IRS functions as this "uncertain debtor" — you cannot freely access what is legally yours

**Roth IRA Treatment**: Contributions at 30% proxy rate (`roth_contributions_rate: 0.30`); earnings follow traditional retirement rules.

### 7.5.2 AMJA — Net Accessible Value

> **Position**: Zakat is due annually on the **net accessible value** (vested balance minus taxes and penalties).

**ZMCS Config**: `zakatability: 'net_accessible'`. The 10% penalty is US law, from `countries/us.json`

**Scholarly Basis (AMJA fatwas [82475](https://www.amjaonline.org/fatwa/en/82475/zakat-on-401k-shares) and [82216](https://www.amjaonline.org/fatwa/en/82216/zakat-details), and item 34 of its [2019 recommendations](https://www.amjaonline.org/declaration-articles/recommendations-of-the-16-th-annual-imams-conference-on-contemporary-financial-issues-real-estate-and-retirement-accounts))**:

1. **Ownership is Established**: The assets are legally owned once vested
2. **Penalty is Merely a Cost**: The 10% penalty is a cost of liquidation, not a Shariah barrier to ownership
3. **The Asset has Nama'**: The funds grow and are productive — a key condition for Zakat

**Formula**:
```
Net Accessible Value = Vested Balance × (1 - Tax Rate - Penalty Rate)
Zakat Due = Net Accessible Value × 2.5%
```

### 7.5.3 Imam Tahir Anwar — Full Balance

> **Position**: The **full vested balance** is zakatable regardless of age or penalties, because the account holder owns it completely (*Milk Tām*).

**ZMCS Config**: `zakatability: 'full'`

**Basis**: Imam Tahir Anwar teaches that the full amount counts ([talk](https://www.youtube.com/watch?v=ZNBkJzQ9MPs)). The written answer that ZakatFlow cites is by another Hanafi scholar, [Mufti Ebrahim Desai](https://islamqa.org/hanafi/askimam/81435/how-do-i-pay-zakat-on-my-401k-plan/).

1. **Ownership is Complete**: The account holder is the legal owner of the full vested balance
2. **Penalties are Irrelevant**: Government-imposed penalties do not negate the Shariah reality of ownership
3. **Consistent Treatment**: Aligns with the Hanafi approach that all owned wealth (including jewelry, all investments) is zakatable

**Formula**:
```
Zakat Due = Full Vested Balance × 2.5%
```

### 7.5.4 Dr. Al-Qaradawi — Net Accessible Value

> **Position**: Savings from work count once the employee can take possession of them. ZakatFlow applies this to a US retirement account as its **net accessible value**.

**ZMCS Config**: `zakatability: 'net_accessible'`

**Basis**: In *Fiqh al-Zakah* ([Vol. 1, on employees' end-of-service payments and savings](https://qaradawibooks.com/read-30-1)), Dr. Al-Qaradawi rules that such savings count once the employee can take them, and not while they are out of reach. We found no ruling of his on a 401(k) or an IRA. Deducting today's tax and penalty is ZakatFlow's reading. The [IslamOnline page](https://fiqh.islamonline.net/en/zakah-on-retirement-accounts) that this document used to cite gives the answers of two other scholars:

1. **Dr. Muzammil Siddiqi**: Zakat is due on wealth "that one owns and has the freedom to use". Money that an employee puts in by choice counts. Money that an employer or a government policy takes counts once it can be withdrawn.
2. **Dr. Abdul-Azeez Al-Qassar**: Pension money counts once it is in the person's possession.

### 7.5.5 Hanafi and Shafi'i: Full Vested Balance

> **Position**: The full vested balance counts at any age. Taxes and penalties are not deducted.

**ZMCS Config**: `zakatability: 'full'`

**Basis**:

- SeekersGuidance, [Hanafi](https://seekersguidance.org/answers/hanafi-fiqh/zakat-on-401kretirement-plans/) and [citing Al-Nawawi's *Minhaj*](https://seekersguidance.org/answers/zakat/should-i-pay-zakat-on-a-401k-retirement-plan/): Zakat falls due when the owner has full access, for every past year, and paying each year is advised. Penalties or taxes may be deducted for an early withdrawal or cancellation. ZakatFlow counts the balance every year, as advised.
- Mufti Ebrahim Desai, [Hanafi](https://islamqa.org/hanafi/askimam/81435/how-do-i-pay-zakat-on-my-401k-plan/): the full vested balance, before penalties and taxes.
- Shafi'i, for accounts that the owner controls: the [International Islamic Fiqh Academy, Resolution 143](https://iifa-aifi.org/en/32897.html), Jordan's [General Iftaa' Department, 3253 and 3320](https://www.aliftaa.jo/research-fatwa-english/3320/Zakah-on-Severance-Pay-Retirement-and-Savings-Compensation-), Malaysia's [Al-Kafi 2030](https://muftiwp.gov.my/ms/artikel/al-kafi-li-al-fatawi/6243) and Singapore's [MUIS fatwa on CPF savings](https://www.muis.gov.sg/resources/khutbah-and-religious-advice/fatwa/fatwa-on-cpf-savings--english/).
- Shafi'i, for locked pensions: these bodies say that money which the owner can't reach or direct waits until it is received, with nothing due for past years. The calculator doesn't ask about this, so leave such a pension out.

### 7.5.6 Maliki and Hanbali: Net Accessible Value

> **Position**: An account that the owner can direct and draw from counts every year, at its **net accessible value**. A locked pension waits until it is received.

**ZMCS Config**: `zakatability: 'net_accessible'`

**Basis**:

- **Both schools**: The [International Islamic Fiqh Academy, Resolution 143](https://iifa-aifi.org/en/32897.html), counts accounts that the owner controls every year, and exempts locked funds until they are received.
- **Maliki**: [IslamWeb 115971](https://www.islamweb.net/ar/fatwa/115971) and the Fatwa Committee of Awqaf Abu Dhabi, citing *Al-Mudawwana*, on locked funds.
- **Hanbali**: Dr. al-Ghufaili, [*Nawazil al-Zakah*, p. 281](https://shamela.ws/book/17354/251), [IslamQA 480](https://islamqa.info/en/answers/480) and [IslamWeb 362746](https://www.islamweb.net/ar/fatwa/362746), which is about US 401(k) accounts.

Counting the account every year and also deducting today's tax and penalty is ZakatFlow's reading. No source that we found says both.

### 7.5.7 UK, Based on NZF's Published Guidance: Share of the Fund

> **Position**: A pension counts at any age for the Zakatable share of what its fund holds: 15% for property funds, up to 100%. If the type is unknown, 27% counts. No tax or penalty is deducted ([NZF, Pensions](https://nzf.org.uk/knowledge/pensions/)).

**ZMCS Config**: `zakatability: 'underlying_assets'`. NZF has not reviewed this preset.

### ZakatFlow Implementation Summary

| Methodology | ZMCS `zakatability` | Under 59½ | Over 59½ | Roth Contributions |
| :--- | :--- | :--- | :--- | :--- |
| **Sheikh Joe Bradford** | `conditional_age` | Exempt | First year net of tax (`first_access_method`); 30% proxy thereafter | 30% proxy |
| **AMJA** | `net_accessible` | Net accessible (balance − taxes − 10% penalty) | Net accessible | 100% (accessible) |
| **Al-Qaradawi** | `net_accessible` | Net accessible | Net accessible | 100% (accessible) |
| **Imam Tahir Anwar** | `full` | 100% of vested balance | 100% of vested balance | 100% |
| **Hanafi and Shafi'i** | `full` | 100% of vested balance | 100% of vested balance | 100% |
| **Maliki and Hanbali** | `net_accessible` | Net accessible | Net accessible | 100% (accessible) |
| **UK NZF** | `underlying_assets` | Share by fund type | Share by fund type | Not a UK account |

### 529 College Savings Plans

- **Hanafi**: Parent-owned 529 accounts belong to the parent and are zakatable on the full balance (`full`), while custodial accounts owned by a minor child are exempt until puberty ([Darul Iftaa Chicago Fatwa #1452](https://daruliftaa.us/fatwa/1452/)). The fatwa says that the account must be included every year. It does not say how much, or mention tax, penalties or growth. Counting the full balance is ZakatFlow's reading, until a scholar answers.
- **AMJA**: Zakat is due every year on the amount that could be withdrawn today, after penalties, taxes, and fees ([fatwa 82415](https://www.amjaonline.org/fatwa/en/82415/college-savings-plan-and-zakat)). ZakatFlow uses this guidance for AMJA, Maliki, Hanbali, Shafi'i, and Al-Qaradawi (noting the fallback where a school has no dedicated 529 ruling).
- **Sheikh Joe Bradford** and **Imam Tahir Anwar** have their own rules (see the table below).
- **UK NZF**: We found no NZF guidance on US 529 plans, so a balance is left out and the result is a subtotal. Its guidance on [Child Trust Funds](https://nzf.org.uk/knowledge/is-zakat-due-on-a-child-trust-fund/) is about money that belongs to a child, and gives two views.

The calculator asks for the full balance of plans that the person owns. The methods that count what could be withdrawn also ask how much of it is growth. What was put in comes back untaxed, and the growth is taxed as income with 10% on top ([26 U.S.C. § 529(c)](https://www.law.cornell.edu/uscode/text/26/529) and [§ 530(d)(4)](https://www.law.cornell.edu/uscode/text/26/530)). For $40,000 with $10,000 of growth and an assumed 25% tax rate, $36,500 counts. If the person doesn't know the growth, the full balance counts.

### Account Type Nuances

| Account | Notes |
| :--- | :--- |
| **Roth IRA/401k Contributions** | Always accessible without penalty. Bradford: 30% proxy. Others: 100% |
| **Roth Earnings** | Subject to tax and penalty if under 59½. Follows the methodology's retirement rules. From 59½ no tax is deducted, because a withdrawal is tax-free once the first Roth IRA is 5 years old ([26 U.S.C. § 408A(d)](https://www.govinfo.gov/content/pkg/USCODE-2021-title26/html/USCODE-2021-title26-subtitleA-chap1-subchapD-partI-subpartA-sec408A.htm)). The calculator assumes that it is |
| **HSA** | Accessible for medical expenses at any age → Cash balances 100% zakatable; invested portions follow the methodology's investment rule (e.g., 30% proxy under Bradford). FSAs and HRAs are employer-controlled and exempt. |
| **529 plans & youth education savings** (`education_savings`) | Hanafi: count the full balance on parent-owned 529 accounts ([Darul Iftaa Chicago #1452](https://daruliftaa.us/fatwa/1452/)). AMJA: count what you could withdraw today, after penalties, taxes, and fees ([fatwa 82415](https://www.amjaonline.org/fatwa/en/82415/college-savings-plan-and-zakat)). Sheikh Joe Bradford: nothing until you withdraw, then the amount withdrawn ([March 7, 2026](https://joebradford.substack.com/p/zakat-on-retirement-accounts-a-complete)). Imam Tahir Anwar: count the full balance ([talk](https://www.youtube.com/watch?v=ZNBkJzQ9MPs), at about 38:00). UK NZF: no guidance found |
| **457(b) Governmental** | No 10% penalty → May be more accessible |
| **Defined Benefit Pension** | Apply vested amount; inaccessible until retirement triggers exemption |

---

## 7.6 Cryptocurrency and Digital Assets

### Classical Analogies

> **Majority Contemporary Position**: Cryptocurrency is analogous to either **currency (thaman)** or **trade goods (ʿurūḍ al-tijārah)**, depending on usage.

### Sources in Each Methodology

| Methodology | Source |
|-------------|--------|
| **Hanafi** | [Mufti Faraz Adam](https://darulfiqh.com/shariah-interpretations-of-bitcoin/), [Darul Iftaa Mahmudiyyah](https://askimam.org/public/question_detail/39399) |
| **Shafi'i** | [Malaysia, Federal Territories](https://www.zakat.com.my/info-zakat/jenis-jenis-zakat/zakat-aset-digital/), [Selangor](https://www.zakatselangor.com.my/zakat-kripto/) |
| **Hanbali** | IslamQA [505892](https://islamqa.info/ar/answers/505892) and [563461](https://islamqa.info/ar/answers/563461) |
| **Sheikh Joe Bradford** | [Zakat on Cryptocurrency](https://joebradford.substack.com/p/zakat-on-cryptocurrency) |
| **UK NZF** | [Zakat on Cryptocurrencies](https://nzf.org.uk/knowledge/zakat-on-cryptocurrencies/) |
| **Maliki, AMJA, Dr. Al-Qaradawi, Imam Tahir Anwar** | We found no ruling on the Zakat of crypto. Counting it in full is ZakatFlow's reading |

### Payment Tokens (BTC, ETH, Stablecoins)

**Ruling**: Treated as currency (thaman). Fully Zakatable at market value on your Zakat date.

**Evidence**: These tokens function as mediums of exchange and stores of value—the two defining characteristics of classical monetary instruments.

### Trade Tokens (Altcoins, NFTs for Flipping)

**Ruling**: Treated as trade goods (ʿurūḍ al-tijārah). Full market value is Zakatable.

**Classical Parallel**: Similar to merchandise held for sale. The Mudir (active trader) annual valuation model applies.

### Staking and Network Validation

**Scholarly Position**: Staking is generally permissible as it represents compensation for a service (network validation), not riba (interest).

| Element | Ruling |
|---------|--------|
| **Principal (Staked Amount)** | Zakatable—you retain ownership |
| **Vested/Claimed Rewards** | Zakatable once claimable |
| **Locked/Unvested Rewards** | Exempt (māl ḍimār until vested) |
| **Unbonding Period** | Still yours—Zakatable |

### DeFi and Liquidity Pools

**Most methodologies**: Zakatable on the **current redeemable value** of your position (accounting for impermanent loss). This is ZakatFlow's reading. The rulings that we cite cover coins that are held or traded.

**Sheikh Joe Bradford (*Simple Zakat Guide*, pp. 75–76 & Feb 2026 Crypto Guide)**: Liquidity pool (LP) tokens represent an ongoing project stake rather than liquid currency — the locked principal is **exempt annually while held** (`assets.crypto.liquidity_pool_rate: 0.0` in ZMCS `v1.1.0`), and Zakat is due only on yield/dividends when received and on gross proceeds when sold.

**Caution**: Many DeFi protocols involve riba (interest-bearing lending). Scholars differ on the permissibility of participation. If impermissible, the interest portion must be purified through charitable donation.

**Impermanent Loss**: Under redeemable-value methodologies, calculate Zakat on what you can actually withdraw today, not original deposit value.

### Tokens Held for Use

**Ruling**: Exempt when bought to use a service and not to sell again. Any token bought to resell is zakatable in full ([Islamic Finance Guru](https://www.islamicfinanceguru.com/articles/calculate-zakat-on-crypto-bitcoin-cryptocurrency)).

### NFTs (Non-Fungible Tokens)

| Intent | Ruling |
|--------|--------|
| **Trade (Flipping)** | Zakatable at market value |
| **Personal Collection** | Exempt (qunya) |
| **Utility (Access Passes)** | Generally exempt if used for access, not speculation |

---

## 7.7 The Estimate for Long-Term Shares

### The Problem

Long-term stock investors (Muhtakir) should technically pay Zakat only on a company's underlying zakatable assets (cash, receivables, inventory)—not the full market cap, which includes goodwill, fixed assets, and intangibles.

Calculating this precisely for hundreds of companies is impractical.

### The Solution: an Estimate

AAOIFI Shari'ah Standard No. 35 (4/2/4) lets the zakatable share of a company be [reached through estimation](https://nzf.org.uk/knowledge/zakat-on-share-investments-determining-a-proxy-for-calculation/) when it can't be known. We found no source in which AAOIFI sets a percentage.

> **Proxy**: Sheikh Joe Bradford reports [a market survey](https://joebradford.net/zakat-on-stocks-and-investments-a-complete-guide-for-brokerage-accounts/) in which a typical public company's zakatable assets are **25% to 30%** of its market value. He uses 30%, above the average, as a buffer.

**Bonds and Gold Funds**: The estimate covers shares only. ZakatFlow counts bonds, bond funds and funds that hold gold in full under every methodology.

| Methodology | Source for bonds |
|-------------|------------------|
| **Sheikh Joe Bradford** | ["The principal value of the bond is zakatable as a receivable."](https://joebradford.substack.com/p/how-to-calculate-your-zakat) |
| **AMJA** | [Fatwa #77687](https://www.amjaonline.org/fatwa/en/77687/are-treasury-bonds-halal-how-do-you-pay-zakat-on-them): 2.5% of the original capital, not of the interest |
| **Dr. Al-Qaradawi** | [*Fiqh al-Zakah*, Vol. 1, ch. 10](https://monzer.kahf.com/books/english/fiqhalzakah_vol1.pdf): a bond is a debt expected to be repaid, so Zakat is due on its principal, not on its interest |

For gold funds, the full rate is ZakatFlow's reading of each methodology's own rule that investment gold counts in full. A fund of mining companies holds ordinary shares. None of these sources gives a rule for sukuk or mixed funds, so they follow the rule for shares.

**Research Basis**: NZF analyzed the FTSE 100 with scholars and accountants. For 66 companies, the zakatable share was [below 25%](https://nzf.org.uk/knowledge/zakat-on-share-investments-determining-a-proxy-for-calculation/), so NZF uses 25%.

**Dr. Al-Qaradawi**: We found no source in which he gives 30%. ZakatFlow applies it to his method as its own reading. In [*Fiqh al-Zakah*](https://monzer.kahf.com/books/english/fiqhalzakah_vol1.pdf) (Arabic edition 1/525-529), trading companies pay 2.5% on their Zakatable assets and factories pay 10% of net profits. For a person who owns shares, he leans toward 2.5% of the market value.

### Implementation

| Proxy | Source | Effective Rate |
|-------|--------|----------------|
| **30%** | Sheikh Joe Bradford | 0.75% of market value |
| **25%** | NZF UK, and Hanafi scholars at [FatwaCentre](https://islamqa.org/hanafi/fatwacentre/179045/zakat-on-share-price/) | 0.625% of market value |

**Formula**:
```
Zakat = Market Value × 30% × 2.5% = 0.75% effective rate
```

### When to Use Each Approach

| Situation | Approach |
|-----------|----------|
| Diversified portfolio (ETFs, index funds) | The estimate of your methodology |
| Individual stock with published financials | Calculate from balance sheet |
| Day trading positions | 100% market value (*Mudir* treatment) |

The estimate applies only to the methodologies that count a company's Zakatable assets: Sheikh Joe Bradford, Hanbali and Al-Qaradawi (30%), and Hanafi and UK NZF (25%). Shafi'i and Imam Tahir Anwar count the full value, AMJA counts the dividends, and Maliki counts shares when they are sold.

### Each School's Position

> Classical books don't mention shares, so each school's rule is applied by today's scholars.

- **Hanafi**: Shares bought to keep count only for the owner's part of the company's zakatable assets ([Darul Uloom Deoband #15178](https://islamqa.org/hanafi/darulifta-deoband/22635/how-do-we-calculate-zakah-for-money-invested-in-and-earned-from-share-trading/), Mufti Taqi Usmani, [SeekersGuidance](https://seekersguidance.org/answers/hanafi-fiqh/how-is-zakat-calculated-on-long-term-investments/)). When company figures are unavailable, AAOIFI Standard 35 and [Kuwait Zakat House](https://www.zakathouse.org.kw/pdfencyclopedia/shares2013.pdf) permit estimation: [Mufti Faraz Adam / NZF UK](https://darulfiqh.com/research/zakat-on-share-investments-determining-a-proxy-for-calculation/) and FatwaCentre use 25%, while [Mufti Muhammad ibn Adam](https://islamqa.org/hanafi/daruliftaa/8498/zakat-on-shares/) counts full market value. ZakatFlow uses 25% for long-term shares and 0% on rental Equity REIT property principal (dividends count as cash), following [Mufti Faraz Adam (2021)](https://darulfiqh.com/qa/worship/is-it-permissible-to-invest-in-a-property-fund-and-what-is-the-zakat-liability-on-such-a-fund/) and [Darul Iftaa Mahmudiyyah #1106](https://daruliftaazambia.com/fatwa?id=1106).
- **Hanbali**: Contemporary Saudi and Hanbali authorities hold that long-term investment shares are zakatable only on the company's underlying zakatable assets, while rental-property REIT buildings are exempt on principal with Zakat due on distributed rent ([Saudi ZATCA Individual Zakat Guide §3.6 & §3.8](https://zatca.gov.sa/ar/HelpCenter/guidelines/Documents/Zakat_Individual.pdf), Ibn ʿUthaymīn *Majmūʿ al-Fatāwā* 18/199, Permanent Committee *Fatāwā al-Lajnah* 9/341, Dr. al-Ghufailī *Nawāzil al-Zakāh* pp. 175–184, [IslamQA #69912](https://islamqa.info/en/answers/69912), [IslamQA #338679](https://islamqa.info/ar/answers/338679), OIC IIFA Res. 28). When the figures are not known, Res. 28 counts only the dividends. The 30% estimate that ZakatFlow uses instead is its own reading. Rental REITs count at 0% on the property. A fund that buys property to sell is trade goods, at full value (Ibn ʿUthaymīn 18/226, quoted in IslamQA #338679).
- **Maliki**: Shares held until their price rises count once, when sold ([Dar al-Ifta](https://www.dar-alifta.org/ar/fatwa/details/17585)).
- **Shafi'i**: Southeast Asian Shafi'i state fatwa councils assess market value of shares at 100% ([Pejabat Mufti Wilayah Persekutuan 94th Meeting](https://www.zakat.com.my/info-zakat/jenis-jenis-zakat/zakat-saham/), [Lembaga Zakat Selangor](https://www.zakatselangor.com.my/zakat-pelaburan/), [Singapore MUIS](https://www.zakat.sg/types-of-zakat/zakat-on-shares/)). Middle Eastern Shafi'i authorities ([Jordan General Iftaa' Department #3279](https://www.aliftaa.jo/research-fatwas/3279), [Egypt Dar al-Ifta](https://www.dar-alifta.org/ar/fatwa/details/22181)) count the underlying zakatable assets and the profits (Jordan), or only the dividends of companies that do not trade (Egypt). ZakatFlow's Shafi'i preset follows the published Southeast Asian 100% view.

**AMJA**: Its scholars have given more than one answer on shares that are kept. ZakatFlow follows [fatwa 82475](https://www.amjaonline.org/fatwa/en/82475/zakat-on-401k-shares), which counts only the dividends. The [2019 recommendations](https://www.amjaonline.org/declaration-articles/recommendations-of-the-16-th-annual-imams-conference-on-contemporary-financial-issues-real-estate-and-retirement-accounts) (items 36 and 37) count the owner's part of the company's Zakatable assets, and only the dividends if it has none. Which answer AMJA stands by is an open question ([#365](https://github.com/naheed/zakah/issues/365)).

---

## 7.8 Employee Compensation Plans (RSU, ESPP, Stock Options)

### The Core Principle: Milk (Ownership)

> **Classical Rule**: Zakat is only obligatory on wealth that is **fully owned** (Milk Tām). Promises of future wealth, conditional grants, and unvested awards do not meet this criterion.

### Restricted Stock Units (RSUs)

| Status | Ruling | Rationale |
|--------|--------|-----------|
| **Unvested** | **NOT Zakatable** | You have a promise, not property. Ownership is conditional on future service |
| **Vested** | **Zakatable at market value** | Upon vesting, shares transfer to you—ownership is complete |

**Classical Parallel**: Similar to *'Ata* (gift)—not owned until actually delivered.

### Employee Stock Purchase Plans (ESPPs)

**Ruling**: Once shares are purchased and in your brokerage account, apply the Mudir/Muhtakir distinction:

| Intent | Treatment |
|--------|-----------|
| **Immediate Sale (Flipping)** | 100% market value (Mudir) |
| **Long-term Holding** | The rule of your methodology for long-term shares |

**Note on Discount**: The 15% purchase discount creates instant gain. If you immediately sell ESPP shares, the entire proceeds are cash and Zakatable.

### Stock Options (ISO and NQSO)

| Status | Ruling | Rationale |
|--------|--------|-----------|
| **Unexercised Option** | **NOT Zakatable** | You own the right to buy, not the shares themselves |
| **Exercised (Shares Held)** | **Zakatable at market value minus strike price** | Upon exercise, shares become yours |
| **Cashless Exercise** | Net proceeds are cash → Zakatable |

**Classical Parallel**: An option is like *Khiyar al-Shart* (conditional right)—you have a contractual right, not a proprietary interest.

### Phantom Stock and SARs (Stock Appreciation Rights)

**Ruling**: **NOT Zakatable until paid out as cash.**

**Rationale**: These are purely contractual arrangements. You never own shares; you receive cash based on share price appreciation. Until the cash is paid, nothing is owned.

### Unvested Employer Match (401k)

**Ruling**: **NOT Zakatable until vested.**

The employer's matching contribution is a conditional promise. Only upon vesting does the ownership transfer occur.

---

## 7.9 Real Estate and Property

### The Intent Principle (Niyyah)

> **Core Rule**: The same property can be exempt or fully Zakatable based entirely on the owner's intent at acquisition and holding.

| Intent | Treatment | Rate |
|--------|-----------|------|
| **Personal Residence** | Exempt (Qunya) | 0% |
| **Rental Income** | Income Only | 2.5% on net rent (10% under Al-Qaradawi) |
| **Trade/Flipping** | Full Market Value | 2.5% annually |
| **Land Banking/Speculation** | Full market value in most methodologies; once, when sold, under Maliki and Bradford | 2.5% annually, or 2.5% once |

### Rental Property: The Scholarly Debate

#### Majority Position (2.5% on Accumulated Net Income)
The structure itself is exempt as a productive asset—analogous to agricultural land. Zakat is due only on the net rental income once it accumulates in cash, reaches Nisab, and a year passes.

#### Al-Qaradawi's Position (10% on Net Rental Income — Agricultural Analogy)
Dr. Yusuf Al-Qaradawi agrees that the rental building itself is an exempt productive asset (`rental_property.zakatable: false`), but analogizes rental buildings to land watered by rain (*ʿushr*):
- Zakat is due on **net rental income at 10%** (or 5% on gross rent if expenses are not deducted), without waiting for a Hawl.
- Implemented in ZakatFlow via ZMCS `v1.0.1` multi-rate calculation (`rental_property.income_rate: 0.10`).

### Land Banking and Speculation

**Most methodologies, including UK NZF**: If land was purchased with the clear intention of selling for profit or capital appreciation, Zakat is due annually at 2.5% of its approximate sale price.

**Sheikh Joe Bradford (*Simple Zakat Guide*, p. 64)**: Inactive or undeveloped land held passively as a long-term investment (not actively marketed/flipped) is **exempt annually while held** (`land_banking: { zakatable: false, rate: 0.0 }` in Bradford's ZMCS config); Zakat is paid once on the net proceeds when sold. Active flipping/properties listed for sale (`for_sale`) remain zakatable annually at 100% of market value.

**Maliki**: Land held until its price rises counts once, when it is sold ([Dar al-Ifta](https://www.dar-alifta.org/ar/fatwa/details/12697)).

**Alternative Timing**: Some scholars permit deferring payment until the land is sold, then paying for all prior years based on each year's value.

### Undecided Intent

- **Shaykh Ibn 'Uthaymin** (Hanbali): no Zakat until there is a firm intention to sell ([IslamQA 117711](https://islamqa.info/en/answers/117711), *Majmu' al-Fatawa* 18/232).
- **AMJA**: Zakat is due every year on land that was not bought to live on, also while the owner is unsure ([fatwa 76477](https://www.amjaonline.org/fatwa/en/76477/paying-zakat-on-land-when-i-am-unsure-what-i-intend-to-do-with-it)).

### REITs (Real Estate Investment Trusts)

Each methodology sets its own share for REITs (`reits_rate`), which can differ from its share for stocks:

| REIT Type | Ruling |
|-----------|--------|
| **Equity REITs** | Hanafi and Hanbali: 0% of the property value. NZF: 15%. Sheikh Joe Bradford and Al-Qaradawi: 30%. Shafi'i and Imam Tahir Anwar: 100%. Maliki: when sold. AMJA: dividends only. Ensure Shariah-compliance |
| **Mortgage REITs** | Impermissible—avoid entirely (interest-based) |
| **Dividends** | Add to cash holdings for Zakat calculation |

For Hanafi, Hanbali and UK NZF, the share for REITs is partly ZakatFlow's reading. See each school's position in section 7.7.

---

## 7.10 Business Assets and Commercial Zakat

### AAOIFI Corporate Zakat Standard

> **Formula**: Zakat = (Current Assets - Current Liabilities) × 2.5%

This is the Net Current Assets method codified in AAOIFI Financial Accounting Standard (FAS) 39, superseding FAS 9 as of 2021.

### Zakatable Business Assets

| Asset | Treatment | Notes |
|-------|-----------|-------|
| **Cash & Bank Balances** | Fully Zakatable | Include foreign currency at current rates |
| **Inventory (Finished Goods)** | Zakatable at Market Value | Resale price on Zakat date, NOT cost |
| **Inventory (Raw Materials)** | Zakatable at Replacement Cost | Current wholesale price |
| **Work-in-Progress** | Zakatable | Materials + labor invested to date |
| **Accounts Receivable** | Zakatable (Good Debt) | Amounts owed by solvent debtors. Counted every year in the Maliki school too, unlike personal loans |
| **Short-term Investments** | Zakatable | Marketable securities |

### Exempt Business Assets (Fixed Assets)

| Asset | Ruling | Rationale |
|-------|--------|-----------|
| **Equipment & Machinery** | Exempt | Tools of production |
| **Business Vehicles** | Exempt | Not held for resale |
| **Office Buildings** | Exempt | Operational premises |
| **Intellectual Property** | Exempt | Unless actively being sold |
| **Goodwill** | Exempt | Intangible—not liquid, growing wealth |

### Service Businesses (Consultants, Freelancers, SaaS)

**Dr. Yusuf Al-Qaradawi's Position**: Service businesses lack inventory. Zakat is primarily due on net profits and accumulated cash—not on capital equipment.

**Application**:
- Cash & Savings: Fully Zakatable
- Accounts Receivable: Good debt is Zakatable
- Equipment (laptops, tools): Exempt—tools of the trade
- Net Profits: Zakatable once held for one year

### Family LLCs and Holding Companies

For **pass-through entities**, the Zakat obligation falls on individual owners (family members) proportionally—not the company itself.

**Calculation**: Each owner calculates their pro-rata share of the LLC's zakatable assets (cash, inventory, receivables) after deducting their share of current liabilities.

**Source**: NZF UK, ResearchGate Islamic Finance Studies

---

## 7.11 Trusts and Beneficial Ownership

### The Ownership Principle (Milk Tām)

> **Classical Rule**: Zakat is only obligatory on wealth that is **fully owned**. Promises of future wealth, conditional grants, and assets under another's control do not meet this criterion.

**Sources**: AMJA fatwas [22149](https://www.amjaonline.org/fatwa/en/22149/is-it-obligatory-to-pay-zakat-on-money-held-in-trust) and [3374](https://www.amjaonline.org/fatwa/en/3374/paying-zakat-on-trust-funds), [Sheikh Joe Bradford](https://joebradford.net/newsletter/zakat-on-retirement-accounts/), [SeekersGuidance (Hanafi)](https://seekersguidance.org/answers/hanafi-fiqh/who-pays-zakat-on-a-trust-fund-if-the-beneficiary-has-no-access-to-it/) and [NZF, on bare trusts](https://nzf.org.uk/knowledge/debts-owed-to-you/). They give the principle. Except for AMJA, applying it to each kind of US trust below is ZakatFlow's reading.

### Revocable Trusts (Living Trusts)

| Ruling | Liable Party | Rationale |
|--------|--------------|-----------|
| **Zakatable** | Settlor | Settlor retains power to revoke, amend, or reclaim assets |

**Malaysia Note (IIUM Law Journal)**: The nature of living trusts where the settlor retains control may conflict with Islamic principles of Hibah (gift) and succession.

### Irrevocable Trusts

| Beneficiary Status | Ruling |
|-------------------|--------|
| **No Immediate Access** | Exempt until distribution |
| **Current Access/Distribution** | Zakatable to beneficiary upon receipt |
| **Discretionary Trust** | Exempt until trustee makes distribution |

**Principle**: The beneficiary becomes liable for Zakat only when they gain proprietorship, possession, and full ownership of the distributed assets.

### Trustees

> **Trustees are NOT liable for Zakat.** They are mere agents managing trust property—not owners. The obligation falls on the settlor (revocable) or beneficiary (irrevocable upon distribution).

### Waqf (Charitable Endowment)

| Ruling | Zakatable? |
|--------|------------|
| **Exempt** | No |

Waqf assets are not privately owned—ownership has been transferred to Allah for perpetual charitable benefit. Once designated as Waqf, the asset cannot be sold, transferred, or given away. Zakat is not levied on public or charitable endowments.

**Source**: waqf.org, ZATCA Saudi Arabia, Cambridge University Press

### Minor Beneficiaries

| Position | Ruling |
|----------|--------|
| **Majority (Maliki, Shafi'i, Hanbali)** | Zakat is obligatory on minors' property; guardian pays from child's wealth |
| **Hanafi** | Not obligatory until child reaches maturity (bulugh) |
| **UK Child Trust Funds (NZF UK)** | May defer until accessible, then backdate for all prior years |

**Source**: [NZF UK](https://nzf.org.uk/knowledge/is-zakat-obligatory-on-children/), [SeekersGuidance](https://seekersguidance.org/answers/hanafi-fiqh/who-must-pay-zakat-on-money-held-in-a-childs-name/)

**In ZakatFlow**: Household mode combines the assets of you and your spouse. It leaves out assets that belong to children, whichever methodology you select. This is a product choice, not a ruling. Children are encouraged to work out their own Zakat separately, so that they build the habit.

### Regional Fatwas on Trusts

#### Malaysia (Selangor Fatwa Committee)
Unit trust funds are zakatable as **'Arud Tijarah** (trade goods) at 2.5% of the value of shares and income generated.

#### Indonesia (MUI - Indonesian Ulema Council)
Zakat is mandated on legal entities if their assets meet general provisions: Nisab, Hawl, and 2.5% rate. Indonesia exhibits "fatwa pluralism" with various organizations issuing guidelines.

#### Australia (fatwa.org.au)
Follows classical fiqh principles—settlor liable for revocable trusts, beneficiary for irrevocable upon distribution.

---

## 8. Zakat Distribution Best Practices

> Based on Classical Jurisprudence and Modern Scholarship

### 8.1 The Eight Categories of Recipients (Asnaf)

The Quran (9:60) specifies eight categories of eligible Zakat recipients:

1. **Al-Fuqara'** (The Poor) — Those whose needs exceed their means
2. **Al-Masakin** (The Needy) — Those in hardship but not absolute poverty
3. **Al-'Amilin** (Zakat Administrators) — Collectors and distributors
4. **Al-Mu'allafah Qulubuhum** (Hearts to be Reconciled) — New Muslims or potential converts
5. **Ar-Riqab** (Freeing of Bondage) — Historically for freeing slaves; today some scholars apply to human trafficking victims
6. **Al-Gharimin** (The Debtors) — Those in debt who cannot repay
7. **Fi Sabil Allah** (In the Cause of God) — See Section 5.2 for Hanbali/modern debate
8. **Ibn as-Sabil** (The Wayfarer) — Travelers in need

### 8.2 Forgiving Debt as Zakat

| Position | Ruling | Reasoning |
| :--- | :--- | :--- |
| **Majority** (Hanafi, Hanbali, Maliki) | **No** | Zakat requires *Tamlik* (transfer of ownership); forgiving debt destroys a liability, doesn't transfer an asset |
| **Minority** (Shafi'i, Hasan al-Basri) | **Yes, in certain cases** | Relieving a debtor (Al-Gharimin) is financial support explicitly mentioned in the Quran |

**Recommendation**: If you wish to forgive a debt, calculate the amount, pay it as Zakat to a **separate** eligible recipient, then forgive the original debt as Sadaqah (voluntary charity). This satisfies the *Tamlik* requirement.

### 8.3 Practical Distribution Tips

- **Local vs. Global**: Most scholars permit sending Zakat to distant locations if greater need exists. Some Hanafi opinions prefer local distribution unless local needs are met
- **Verification**: Verify the eligibility of recipients when possible. Use reputable Zakat organizations with scholarly oversight (e.g., Islamic Relief, Zakat Foundation)
- **Timing**: Zakat can be paid early if need is urgent. Calculate annually on your Zakat anniversary (Hawl)
- **When it is due**: Zakat is due as soon as the year ends, and should not be delayed without need. NZF: "Zakat is due immediately upon your Zakat anniversary" ([When to pay Zakat](https://nzf.org.uk/knowledge/when-to-pay-zakat/)). The majority prohibit a delay ([Zakat Foundation](https://www.zakat.org/en/can-zakat-payment-be-delayed-or-advanced/)). Paying in parts is possible, without undue delay ([SeekersGuidance, Hanafi](https://seekersguidance.org/answers/hanafi-fiqh/can-zakat-be-paid-in-installments-or-must-it-be-immediate/)). The Donations page therefore treats a first calculation as due on that day, and does not count down to a later date
- **Documentation**: Keep records of Zakat payments. Some scholars recommend obtaining receipts for accountability

---

## 9. Conclusion

The schools answer the same questions in different ways, each with its own evidence:

- **Hanafi (Al-Hidayah)**: Pragmatic, solvency-based approach from Silk Road merchants
- **Maliki (Mukhtasar Khalil)**: Sophisticated economic theory of liquidity and velocity
- **Shafi'i (Al-Majmu')**: Rigorous theological attachment protecting rights of the poor
- **Hanbali (Al-Mughni)**: Comparative synthesis balancing tradition with rational categorization

Modern scholars build on these foundations to address contemporary instruments:

- **Dr. Yusuf Al-Qaradawi**: The most comprehensive modern treatise (*Fiqh al-Zakah*), comparing the schools and applying them to modern wealth
- **Sheikh Joe Bradford**: Rulings for Muslims in the United States, with caution on jewelry and Nisab
- **AMJA**: Fatwas for Muslims in North America, and the [recommendations of its 16th Imams' Conference](https://www.amjaonline.org/declaration-articles/recommendations-of-the-16-th-annual-imams-conference-on-contemporary-financial-issues-real-estate-and-retirement-accounts) (2019, items 34 to 38), which count what a person can reach today. AMJA says that the recommendations are not its final resolutions
- **Imam Tahir Anwar**: A Hanafi approach that counts everything a person owns
- **NZF**: Published guidance for Muslims in the UK. NZF has not reviewed ZakatFlow's preset

### Open Questions

ZakatFlow still needs an answer from a scholar on these:

- How much of a long loan the Maliki school deducts ([#364](https://github.com/naheed/zakah/issues/364)).
- Which of its answers on long-term shares AMJA stands by ([#365](https://github.com/naheed/zakah/issues/365)).
- Which payments on a long loan Imam Tahir Anwar deducts, and which Nisab he uses for gold on its own ([#366](https://github.com/naheed/zakah/issues/366)).

ZakatFlow implements these positions through the **Zakat Methodology Configuration Standard (ZMCS)**. Each rule names its source, or says that it is ZakatFlow's reading. See [ZMCS_SPECIFICATION.md](ZMCS_SPECIFICATION.md) for the full technical specification.

---

## References

### Primary Sources (Classical)
1. Al-Marghinani, *Al-Hidayah* (12th century)
2. Khalil ibn Ishaq, *Mukhtasar Khalil* (14th century)
3. Al-Nawawi, *Al-Majmu' Sharh al-Muhadhdhab* (13th century)
4. Ibn Qudamah, *Al-Mughni* (13th century)

### Contemporary Scholarly Works
- AAOIFI Shari'ah Standard No. 35: Zakat
- AAOIFI Financial Accounting Standard (FAS) 39 (supersedes FAS 9, 2021)
- Mufti Taqi Usmani, *Fatawa on Zakat and Modern Finance*
- Sheikh Joe Bradford, *Simple Zakat Guide: Understand and Calculate Your Zakat* (3rd Ed., March 2022; [simplezakatguide.com](https://simplezakatguide.com/))
- AMJA (Assembly of Muslim Jurists of America), Fatwas 82475 and 82216 on retirement accounts, among others
- Imam Tahir Anwar, [All Things Zakat: From Stocks to Livestock](https://www.youtube.com/watch?v=ZNBkJzQ9MPs)
- National Zakat Foundation UK, *Zakat on Investments Guide*
- Islamic Finance Guru, *Zakat on Stocks and Shares*

### Digital Assets References
- See the sources for each methodology in section 7.6

### Distribution and Recipient References
- Ibn Qudamah, *Al-Mughni* — Fi Sabil Allah analysis
- Al-Nawawi, *Al-Majmu'* — Forgiving debt as Zakat minority view
- AMJA, IslamQA, Darul Uloom — Contemporary fatwas on distribution

---

*This document is for educational purposes. Consult a qualified scholar for specific rulings on your situation.*