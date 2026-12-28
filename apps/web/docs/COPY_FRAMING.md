# Encryption & Privacy Copy Framing

**Purpose:** Keep sign-in, encryption, and privacy claims accurate and consistent across all user-facing surfaces (Auth, Settings, Share, Logout, Privacy Policy, etc.).

---

## Principles

1. **Accurate:** We encrypt data in the browser before storage; we only store ciphertext. We do not read or use decrypted data. In Managed mode we store the user's key; in Sovereign mode only the user has the key. Zakat reports are different: their key stays in the browser that saved them, in both modes.
2. **Consistent:** Use the same framing everywhere rather than mixing "not even our team" with "we never see" and "only you can access."
3. **Tier-aware:** Where relevant, distinguish Managed (we can assist recovery; key in our DB under RLS) vs Sovereign (only you with recovery phrase). Don't overclaim "no one else" while we store the key in Managed mode.

---

## Preferred phrasing

| Claim | Use | Avoid |
|-------|-----|--------|
| **Encryption** | "Encrypted in your browser before storage" / "We only store encrypted data" | "Full encryption" (vague); "end-to-end encrypted" for assets, bank data or donations, because Managed mode stores the key |
| **Access** | "In Managed Mode we also store the key" / "In Sovereign Mode we cannot read it" | "Our servers cannot read it" or "only you can decrypt it", unless it is about Sovereign mode or saved calculations |
| **Other devices** | "Your accounts and donations open on any device. A Zakat report opens only in the browser that saved it" | "Open your reports on any device" |
| **Scope** | "Saved calculations, assets, donations and bank connection details" when listing what's encrypted | "Your financial data" alone (fine but less specific) |
| **Sign-in (Google)** | "Continue with Google" (primary CTA). Use `aria-label="Continue with Google"` on the button. | — |
| **Footer (Auth)** | "By signing in, you agree to our Privacy Policy. Your data is encrypted in your browser before it is stored." (link to /privacy) | "privacy-first approach" without linking to policy |

---

## Surfaces to keep aligned

- **Auth** (`pages/Auth.tsx`): Sign-in page bullets and footer
- **LogoutSuccess**: Post-logout reassurance
- **PersistenceChoiceModal**: Cloud vs local choice security note
- **ShareReport** and **SharedReport**: Sharing a report with a spouse. The key is only in the link, so "we can't read what you share" is true in both modes. Say that we don't send an email
- **Invite page** (`pages/Invite.tsx`): Meta description (privacy-focused, encrypted); what the person who invited them sees
- **Referral / social share** (`ReferralWidget.tsx`): When mentioning saving, use "with encrypted storage" or "only you can decrypt it"; keep Twitter short ("your data stays encrypted")
- **SecuritySettings**: Managed vs Sovereign explanation (already accurate)
- **Privacy Policy** (`content/privacy.ts`): Full policy; keep Managed/Sovereign distinction

---

## Referral and social share messages

When copy mentions saving or privacy in share messages (WhatsApp, Twitter, Facebook, LinkedIn, email):

- Prefer **"save your calculation with encrypted storage"** to "save securely" so encryption is explicit.
- Where length allows (e.g. email, Facebook), add **"only you can decrypt it"** for consistency.
- Twitter: keep under character limit; use **"your data stays encrypted"** as a short privacy line.

---

## Audience Principles (Methodology & Docs)

### 1. The Giver (Consumer)
**Goal:** "Understand enough to feel confident."
*   **Tone:** Reassuring, Educational, Simple.
*   **Data Depth:** Focus on **Principles & Outcomes** (e.g., "Jewelry is exempt"). Avoid exposing raw parameters unless necessary.
*   **Key Surface:** `/methodology`
*   **Do:** Use "Scholarship differs on this..." / "ZakatFlow allows you to follow..."
*   **Don't:** Overwhelm with Fiqh jargon (Istihsan, 'Illah) without plain-English context.

### 2. The Contributor (Scholar/Dev)
**Goal:** "Verify mapping of Fiqh to Code."
*   **Tone:** Precise, Technical, Transparent.
*   **Data Depth:** Focus on **Parameters & Types** (e.g., `jewelry.zakatable: false`).
*   **Key Surface:** `/methodology/zmcs`
*   **Do:** Use exact JSON keys and ZMCS schema definitions.
*   **Don't:** Use marketing fluff. Be strictly factual about the logic.
