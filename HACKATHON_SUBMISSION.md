# HackwithHyderabad 3.0 — Submission Kit (LEDGERIFY)

Everything you need to push to GitHub, record the 3-minute demo, document Band usage, and publish your team articles/social posts.

---

## 1. 3-Minute Demo Video Script

Before hitting record, click **Reset Demo** in the top-right corner so **Sri Balaji Traders** is clean.

| Time | Screen / Action | What to Say |
|---|---|---|
| **0:00 – 0:25** | Show the full dashboard & **Chase First Today** queue | *"Distributors lose lakhs in delayed receivables because accounts teams treat every overdue invoice the same. They forget who promised what, which invoice had a GST dispute, and which tone backfired. We built **LEDGERIFY** — a Payment Collections Agent with long-term memory powered by **Hindsight** and **Groq**."* |
| **0:25 – 0:50** | Point to **#1 Sri Balaji Traders (₹1,80,000 overdue)** | *"At the top of our **Chase First Today** queue is Sri Balaji Traders, ₹1.8 lakh overdue across two invoices. Our SQLite ledger handles money totals deterministically, while Hindsight handles behavioral memory."* |
| **0:50 – 1:25** | Toggle **Hindsight Memory OFF**, then toggle **ON** | *"Watch what happens when memory is OFF: the agent drafts a generic reminder email. Now watch when we turn Hindsight Memory ON: it recalls that a harsh email upset Ramesh and caused a 2-week silence, so it warns us to avoid firm emails and recommends a friendly morning phone call after month-end instead."* |
| **1:25 – 2:05** | Click **+ Demo GST Note** -> **Save & Retain to Memory** | *"Now let's watch it learn live. Suppose Ramesh calls and says the GST number on INV-2041 is wrong. We save that note — calling Hindsight `retain` — and immediately re-draft. Look at the new draft: it puts the GST invoice correction FIRST before asking for NEFT."* |
| **2:05 – 2:35** | Click **✦ What Have We Learned? (Reflect)** | *"Clicking Reflect calls Hindsight `reflect` to synthesize a full customer playbook: best channel, what to avoid, payment rhythm, and active blockers."* |
| **2:35 – 3:00** | Click **Record Payment** (partial or full) & **Export CSV** | *"When a payment arrives, we log partial or full settlement, update the Chase First queue in real time, and export the prioritized ledger to CSV. Every follow-up gets smarter over time."* |

---

## 2. GitHub Upload Checklist

1. Create an empty repository on [github.com/new](https://github.com/new) named `collections-agent` (do not initialize with README).
2. Inside the `collections-agent` folder, verify secrets are ignored before committing:

```bash
git init
git status
```

Confirm `.env`, `.venv/`, and `collections.db` do **NOT** appear in `git status`. Then push:

```bash
git add .
git commit -m "LEDGERIFY: B2B Payment Collections Agent with Hindsight memory"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/collections-agent.git
git push -u origin main
```

---

## 3. Band Desktop Rule Checklist

1. Open **Band Desktop** ([band.ai](https://www.band.ai)) and connect your coding agent inside the `collections-agent` workspace.
2. Run at least one real feature/verification task through Band (for example: *"Verify the Chase First Today priority scoring and add a CSV export endpoint"*), without pasting `.env` keys into any prompt.
3. Save 2–3 screenshots of your Band workspace & agent session for your submission form.

---

## 4. Technical Article Draft (Personalize in Your Own Words)

**Title:** Why B2B Payment Collections Need Long-Term Agent Memory (Built with Hindsight + Groq)

Most accounts receivable reminders fail for a simple reason: **they have amnesia.**

When a distributor follows up on an overdue invoice, a standard automation template sends the exact same polite-then-firm email sequence every week. It doesn't remember that the buyer's accounts team already flagged a wrong GST number, that harsh emails caused a two-week silence last month, or that they only process NEFT runs on Tuesdays.

For **HackwithHyderabad 3.0**, we built **LEDGERIFY**, an adaptive B2B Payment Collections Agent powered by **Hindsight**, **Groq**, **FastAPI**, and **SQLite**.

### Architecture: Deterministic Ledger + Behavioral Memory
We intentionally separated **exact financial math** from **relationship memory**:
1. **SQLite Ledger (`db.py`)** tracks invoice amounts, partial settlements, days overdue, and computes the **Chase First Today** priority queue.
2. **Hindsight (`retain`, `recall`, `reflect`)** gives each customer an isolated memory bank (`collections-agent-<customer_id>`):
   - **`retain`**: Stores every call note, promise-to-pay, dispute, and payment outcome.
   - **`recall`**: Retrieves relevant history before drafting a follow-up so the model avoids past mistakes and resolves blocking disputes (like GST or PO corrections) first.
   - **`reflect`**: Synthesizes multi-month interaction logs into an actionable customer playbook.
3. **Groq (`openai/gpt-oss-120b` with `openai/gpt-oss-20b` fallback)** turns recalled memories into structured channel, timing, tone, and message recommendations—while keeping a human in the loop before sending.

### Why Memory Changes the Outcome
With a single **Memory ON / OFF** switch in the UI, you can immediately see the difference between a generic reminder and a memory-informed follow-up that respects customer preferences and catches billing disputes before asking for payment.

---

## 5. Social Post Draft (LinkedIn / X)

> Built **LEDGERIFY** for **HackwithHyderabad 3.0** — an AI Payment Collections Agent that actually remembers every customer call note, invoice dispute, and tone reaction!
>
> Instead of sending generic overdue reminders that get ignored, LEDGERIFY uses **Hindsight (`retain` / `recall` / `reflect`)** + **Groq** + **FastAPI** to:
> - Rank who to **Chase First Today** by overdue ₹, age, and dispute risk
> - Flag unresolved blockers (like wrong GST or missing PO numbers) *before* asking for payment
> - Warn when a firm email backfired and recommend the channel & timing that actually works
> - Synthesize a full customer playbook with one click
>
> Check out the demo & repo: `<YOUR_GITHUB_URL>`
> #HackwithHyderabad #AI #Hindsight #Groq #Fintech #AIAgents
