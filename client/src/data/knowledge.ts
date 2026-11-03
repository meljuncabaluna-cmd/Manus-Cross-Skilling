export type CategoryId =
  | "process"
  | "workflows"
  | "triage"
  | "bugs"
  | "payments"
  | "risk";

export type Article = {
  id: string;
  title: string;
  category: CategoryId;
  type: "Process update" | "SOP" | "Routing" | "Policy" | "CR library";
  summary: string;
  bullets: string[];
  warning?: string;
  tags: string[];
  source: string;
  updated: string;
};

export const categories: Array<{ id: CategoryId; label: string; short: string; icon: string }> = [
  { id: "process", label: "Manus Process & Updates", short: "Latest Do's, SOP revisions, operational directives", icon: "01" },
  { id: "workflows", label: "Core Workflows & Case Standards", short: "SLAs, case handling, ticket states, CSAT", icon: "02" },
  { id: "triage", label: "Issue Triage & Routing", short: "Master triage matrix, evidence, team accounts", icon: "03" },
  { id: "bugs", label: "Bug Handling & Tech Support", short: "Simple/complex bugs, refunds, engineering", icon: "04" },
  { id: "payments", label: "Payments, Refunds & Subscriptions", short: "Regional refund rules and subscription changes", icon: "05" },
  { id: "risk", label: "Risk, Privacy & Accounts", short: "Deletion, enforcement, website content, GDPR", icon: "06" },
];

export const articles: Article[] = [
  {
    id: "latest-do",
    title: "Manus Process and Updates — Latest Do",
    category: "process",
    type: "Process update",
    summary: "The current operating baseline for Generalist, Knowledge Base, Bug and Technical Resolution workflows.",
    bullets: [
      "Follow the documented workflows in day-to-day operations; deviations lead to immediate QA deductions.",
      "If an edge case cannot be verified in backend logs, or the routing path is unclear, consult Support/SMEs before proceeding. Never guess on complex technical issues.",
      "Complete the mandatory internal note templates for every transfer and escalation.",
      "Keep Payments, Risk, General, and Bug/Tech materials aligned to the linked SOPs and their latest revisions.",
    ],
    warning: "Non-negotiable: when you cannot verify the evidence or route, pause and ask Support/SMEs. Do not close or escalate on assumptions.",
    tags: ["latest", "qa", "mandatory", "SOP", "internal notes"],
    source: "Manus - Process and Updates - Latest · 1B9ji-WS29VZf0N5Dq7in1yoob0Q_VmO00ChLEEXzqbs",
    updated: "02 Nov 2026",
  },
  {
    id: "credit-refund-dispute",
    title: "Credit refund disputes: audit the bucket, not the daily counter",
    category: "process",
    type: "SOP",
    summary: "Refunds route to the permanent Free Credits bucket; they do not return to Daily Refresh.",
    bullets: [
      "Identify whether the task is running, stopped without refund, or stopped and refunded later.",
      "Verify the refund total in Agent Status Query or Task Query; manual refunds require checking rollback logs and the prior ticket.",
      "Audit the original cost split, then verify the positive rollback row and Created At timestamp.",
      "Use: Total Refund − Free Credits Spent = Net Free Credits Increase.",
    ],
    warning: "A refund may be visually stacked into the active task row. Do not promise that the Daily Refresh counter will increase.",
    tags: ["credits", "refund", "rollback", "Free Credits"],
    source: "Manus - Process and Updates - Latest · credit refund disputes section",
    updated: "02 Nov 2026",
  },
  {
    id: "routing-matrix",
    title: "Master triage matrix: classify before you route",
    category: "triage",
    type: "Routing",
    summary: "Start with intent and evidence, then route technical cases to Bug T1 and billing/account cases to Generalist T1.",
    bullets: [
      "Bug: confirmed or suspected technical defect; route through Simple Bug first and escalate to Bug T2 only when unresolved.",
      "AI Capability Limitation: natural model limitation; explain the limit and suggest prompt fixes. No refund.",
      "Product Limitation: known plan, architecture, or resource restriction; explain workaround or route billing/usage to Generalist T1.",
      "Feedback: acknowledge, add the standardized internal note, and transfer to Generalist T1.",
    ],
    warning: "Never escalate to Tier 2 without a provided and verified task link when the issue depends on backend evidence.",
    tags: ["triage", "Bug T1", "Bug T2", "AI limit", "product limit"],
    source: "Issue Classification & Routing · 1MJ2UzIyJWLa4_sU8CE7SsA9ohZUhFfuO7R3MWpL3BdA",
    updated: "02 Nov 2026",
  },
  {
    id: "evidence-protocol",
    title: "Task link & evidence protocol",
    category: "triage",
    type: "SOP",
    summary: "Extract the user intent, platform output, intended design, and scope before troubleshooting.",
    bullets: [
      "If critical details are missing, request them immediately; do not close the case.",
      "No task link: send the Request Task Link CR and halt investigation.",
      "Link shared but inaccessible: request public access or the matching evidence CR.",
      "For team accounts (@manus.ai), make the task accessible before any backend-verified refund or escalation.",
    ],
    tags: ["task link", "evidence", "team account", "CR"],
    source: "Issue Classification & Routing · section 3",
    updated: "02 Nov 2026",
  },
  {
    id: "simple-bug",
    title: "Simple vs complex bug handling",
    category: "bugs",
    type: "SOP",
    summary: "All technical/platform issues begin in Bug T1 and the Simple Bug workflow.",
    bullets: [
      "Simple bugs include visual glitches, minor UI errors, or reproducible frontend issues that do not crash the system.",
      "Complex bugs include explicit error codes, timeouts, freezes, crashes, or failures that persist after troubleshooting.",
      "If the Simple Bug workflow cannot resolve or explain the issue, verify eligibility, issue the approved refund first, then transfer to Bug T2.",
      "Add the required evidence and manually fill missing macro fields such as domain links before transfer.",
    ],
    warning: "The complex-bug path is evidence-led: refund first when eligible, then escalate with a detailed note.",
    tags: ["bug", "timeout", "error 408", "Bug T1", "Bug T2"],
    source: "Manus Bugs & Technical Support Cheat Sheet · 1VEKku4j1g10q3o-wXmh_XMilqzvsGwvHV127gVLjbh8",
    updated: "03 Nov 2026",
  },
  {
    id: "refund-policy",
    title: "Refund & cancellation rules by region",
    category: "payments",
    type: "Policy",
    summary: "Refund eligibility depends on region, current-cycle timing, platform, and remaining monthly credits.",
    bullets: [
      "Turkey/EU/UK: full refund within 14 days; prorated after 14 days.",
      "Brazil: full refund within 7 days; prorated after 7 days when credits remain, including a prior-year subscription exception.",
      "Korea/Taiwan: prorated refund based on monthly credit balance.",
      "Sanctioned regions are not refundable; Russia/Belarus cases transfer to T2.",
      "For an immediate refund, process and finalize the refund first, obtain explicit consent, then cancel immediately. Never use Cancel at Period End for refunds.",
    ],
    warning: "Do not process or promise a refund until the transaction is visible or matched to receipt evidence and the user's account.",
    tags: ["refund", "Stripe", "Apple", "Google Play", "14 days", "7 days"],
    source: "Payments - Refund & Cancellation · 1RmbGQsidUWPEA-Q-4TzLgVhabfNaMzp-Tu2uel0xkO4",
    updated: "01 Nov 2026",
  },
  {
    id: "credits-usage",
    title: "Credits & usage: refresh, expiry, and routing",
    category: "payments",
    type: "Policy",
    summary: "Credits consume in a defined order, follow UTC+0 refreshes, and monthly credits do not roll over.",
    bullets: [
      "Consumption order: event credits → daily credits → monthly credits → add-on credits → free credits.",
      "Refunds return to the Free Credits bucket; monthly credits expire at the end of the billing cycle.",
      "If a task link or failed run explains an abnormal usage claim, transfer to Bug T1; do not process it as a Generalist billing issue.",
      "Auto top-up and add-on eligibility is restricted to the highest-tier plans; explain the plan boundary without promising an exception.",
    ],
    tags: ["credits", "expiry", "daily refresh", "add-on", "Bug T1"],
    source: "Payments - Credits & Usage · 1HgTrOLzMOGNyxHa61uhGGUvEPs-O2BwrJ7EeW7pJevY",
    updated: "29 Oct 2026",
  },
  {
    id: "subscription-lifecycle",
    title: "Subscription lifecycle & platform-specific actions",
    category: "payments",
    type: "SOP",
    summary: "Use the platform-specific cancellation path and verify the user's intent before acting.",
    bullets: [
      "Clarify whether the user wants to cancel the account or the subscription.",
      "Google Play does not support immediate cancellation; instruct the user to turn off auto-renewal.",
      "App Store cancellations use the approved guide; do not process them manually.",
      "For Stripe/Web, cancel at period end when there is no refund request; cancel immediately only after an approved immediate refund.",
    ],
    tags: ["subscription", "Stripe", "Google Play", "App Store", "cancel"],
    source: "Payments - Subscription Lifecycle · 1gXCUqfNbnlAdtiW066kZ_xVddBTRZCxzP8Y4N1cccd8",
    updated: "01 Nov 2026",
  },
  {
    id: "risk-enforcement",
    title: "Risk enforcement: account-level actions",
    category: "risk",
    type: "Policy",
    summary: "Use account-level enforcement and privacy workflows with evidence and the correct T2 owner.",
    bullets: [
      "Separate account cancellation, subscription cancellation, and unauthorized activity before taking action.",
      "Unauthorized activity and enforcement cases transfer to the T2 Risk Team for review; do not cancel the account yourself.",
      "For privacy and deletion requests, follow the documented verification and data-rights path rather than improvising.",
      "Website content enforcement requires the evidence, URL, and internal note trail before escalation.",
    ],
    warning: "Account-level actions are high impact: verify the identity, intent, and evidence before changing access or billing state.",
    tags: ["risk", "privacy", "GDPR", "account deletion", "enforcement"],
    source: "Risk - Enforcement - Account Level · 1UIz7OO-6o1GQxYbNMh-0rYWZWHIwdpCD1_Acx0ZQjPw",
    updated: "01 Nov 2026",
  },
  {
    id: "duplicate-cases",
    title: "Case standards: duplicate and misrouted tickets",
    category: "workflows",
    type: "SOP",
    summary: "Claim and close duplicates directly; use a structured note when bouncing a misrouted ticket.",
    bullets: [
      "For a non-technical Bug T1 bounce-back, record the transfer reason, requested resolution, and actions taken.",
      "Transfer billing, payment, account, and general feedback issues to Generalist T1.",
      "Follow the official macro and internal-note format without custom modifications to escalation wording.",
      "Keep the source article and any screenshots attached to the transfer for QA traceability.",
    ],
    tags: ["duplicate", "internal note", "transfer", "QA"],
    source: "Case Handling_ Duplicate Case Handling · 1oag4nKeCHOKOgtCpHmgFnQOTPLoVtW9riNy2j1aNbjw",
    updated: "03 Nov 2026",
  },
  {
    id: "case-quality-standards",
    title: "Core case standards: SLA, states, and CSAT hygiene",
    category: "workflows",
    type: "SOP",
    summary: "A compact operating checklist for moving a case from intake to resolution without losing QA context.",
    bullets: [
      "Capture the issue, desired outcome, evidence, owner, and next action at intake; keep the ticket in the correct state while waiting for the customer.",
      "Use the team SLA and escalation clock as the source of truth; if the SLA is at risk, leave a clear internal note before transferring or escalating.",
      "Before closing, confirm the requested resolution was answered, the correct CR was used, and the customer has the next step. Preserve CSAT hygiene by avoiding premature closure.",
      "Legal threats, safety concerns, or high-risk language require the documented escalation path and a complete internal note rather than a normal macro reply.",
    ],
    warning: "The case state is part of the operational record: do not leave a ticket waiting, snoozed, or closed without documenting why.",
    tags: ["SLA", "case state", "CSAT", "legal threat", "QA"],
    source: "Core Workflows & Case Standards · mapped from the Drive operating playbook",
    updated: "04 Nov 2026",
  },
  {
    id: "privacy-account-basics",
    title: "Risk, privacy & account basics",
    category: "risk",
    type: "Policy",
    summary: "Keep account changes, password help, deletion, and website-content enforcement on the evidence-led path.",
    bullets: [
      "Verify the account and the user's intent before account deletion, password changes, or any change to access and billing state.",
      "For GDPR/data-rights requests, use the approved verification and privacy workflow; do not expose account information through an unverified channel.",
      "For 404 or website-content enforcement, capture the live URL, the visible issue, screenshots, and the requested action before routing to the owning team.",
      "Unauthorized activity and enforcement cases belong with Risk T2; do not cancel or restrict the account yourself unless the policy explicitly authorizes it.",
    ],
    warning: "Identity and evidence come before account action. When the request is high impact or ambiguous, pause and route to Risk T2.",
    tags: ["GDPR", "password", "404", "website content", "account deletion"],
    source: "Risk - Enforcement - Account Level · 1UIz7OO-6o1GQxYbNMh-0rYWZWHIwdpCD1_Acx0ZQjPw",
    updated: "01 Nov 2026",
  },
];

export const macros = [
  { id: "task-link", title: "Request a share-enabled task link", category: "Evidence", text: "Hi {{customer_name}}, to investigate this accurately, please share the task link with access enabled. Without a verified task link, we cannot validate the backend activity or confirm refund eligibility. Thank you." },
  { id: "ai-limit", title: "AI capability limitation", category: "Triage", text: "Hi {{customer_name}}, this result is a current capability limitation rather than a system error. Please try breaking the request into smaller steps and state the expected output format explicitly. There is no technical refund path for a natural model limitation." },
  { id: "refund-evidence", title: "Refund transaction not visible", category: "Payments", text: "Hi {{customer_name}}, we could not locate the payment in the account records yet. Please send a clear receipt showing the transaction date, amount, payment method, and last four card digits so we can match it before processing any refund." },
  { id: "internal-transfer", title: "Standard internal transfer note", category: "Internal", text: "User ID: [insert]\nIssue: [insert]\nDesired Goal: [insert]\nEvidence / Task Link: [insert]\nActions Taken: [insert]\nRequested Resolution: [insert]\nRoute To: [Bug T1 / Bug T2 / Generalist T1 / Risk T2]\nKB Link: [insert]" },
];

export const triageOutcomes = {
  bug: { label: "Technical bug → Bug T1", tone: "danger", detail: "Start with the Simple Bug workflow. If unresolved, verify evidence and eligibility, issue the approved refund first, then transfer to Bug T2." },
  ai: { label: "AI capability limitation → explain & close", tone: "amber", detail: "Explain the natural model limit, suggest a prompt fix, and close. Do not promise a refund or transfer unless a paid feature failure is reproduced as a technical bug." },
  product: { label: "Product limitation → workaround or Generalist T1", tone: "slate", detail: "Explain the plan, architecture, or resource restriction. Route billing/usage questions to Generalist T1; close general limitation requests with the approved CR." },
  feedback: { label: "Feedback → Generalist T1", tone: "slate", detail: "Acknowledge the request, add the standardized internal note, and transfer to Generalist T1." },
};
