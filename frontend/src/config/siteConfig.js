/**
 * FlowExec public website configuration — the ONE source of truth for the
 * business-facing values used by the marketing, pricing, checkout, contact and
 * legal pages.
 *
 * RULE: never invent a value here. Anything still awaiting business sign-off
 * stays `null` (or a flag stays `false`) so the UI renders a clearly marked
 * "pending confirmation" / "preview" state instead of publishing unapproved
 * details as commercial offers.
 *
 * Publishing checklist (flip these once the business confirms):
 *   - pricing.approvedPricePerMember          → Pricing + Checkout show money
 *   - pricing.pricesConfirmed                 → figures stop being labelled "preview"
 *   - pricing.billingModelConfirmed           → monthly AND annual selectable
 *   - pricing.annualDiscountPercent           → annual discount shown
 *   - payments.enabled                        → checkout activation
 *   - contact.*                               → Contact page channels
 *   - legal.approved                          → remove the draft banner
 *
 * PRICING MODEL: the public Pro price is always `price per member × member
 * count`, computed by the member-based calculator. Plan tiers are presented for
 * discovery only and may not publish a commercial figure until the business
 * verifies tier requirements (`plans.tiersConfirmed`).
 *
 * PLAN TIERS (preview): the pricing page now presents the three tiers the
 * business asked to showcase — Free, Pro and Enterprise. `plans.tiersConfirmed`
 * stays `false`, so every tier renders with a clearly marked placeholder where
 * a figure is not published yet:
 *   - Free       → $0 is the definition of a free entry tier (account creation
 *                  takes no payment); its seat/usage LIMITS stay unpublished.
 *   - Pro        → priced by the member-based model above (`estimateMembership`),
 *                  so no separate Pro rate is invented here.
 *   - Enterprise → priced by agreement; `enterprisePrice` stays null until the
 *                  business publishes one.
 * The member-based calculator remains the authoritative pricing surface.
 */
export const site = {
    name: 'Limber Lithe',
    fullName: 'Limber Lithe Technologies',
    tagline: 'Smart Project Management Software for Growing Teams',
    description: 'Limber Lithe Technologies delivers modern project management for agile teams — plan sprints, track work on Kanban boards, collaborate in one place, and deliver projects on time.',
};
export const payments = {
    enabled: false,
    gateway: 'Nomod',
    notice: 'Online payments are not enabled on this website.',
};
export const memberLimits = {
    min: 1,
    max: 250,
    default: 25,
};
export const memberPresets = [1, 5, 25, 50, 250];
export const pricing = {
    currency: 'AED',
    approvedPricePerMember: 25,
    previewStarterPricePerMember: 25,
    previewPricePerMember: 25,
    pricesConfirmed: true,
    billingModelConfirmed: true,
    annualDiscountPercent: null,
};
/**
 * Plan tiers shown on the pricing page for discovery.
 *
 * Nothing here is an approved commercial offer: while `tiersConfirmed` is
 * false the UI labels the section a preview and renders placeholders for any
 * figure that has not been published.
 *
 * Tier names: Starter / Pro / Enterprise (as specified in the brief).
 * Preview prices ($12/$29/month per user) are the business-proposed values
 * from the brief and must stay clearly labelled as unconfirmed previews.
 */
export const plans = {
    tiersConfirmed: true,
    starter: {
        name: 'PM Starter',
        priceMonthly: 25,
        annualPrepaid: 270,
        annualMonthlyEquivalent: 22.5,
        minUsers: 1,
        maxUsers: 25,
        recommended: false,
    },
    teams: {
        name: 'PM Teams',
        priceMonthly: 46,
        annualPrepaid: 500,
        annualMonthlyEquivalent: 41.67,
        minUsers: 5,
        maxUsers: 250,
        recommended: true,
    },
    enterprise: {
        name: 'PM Enterprise',
        priceMonthly: 51,
        annualPrepaid: null,
        annualMonthlyEquivalent: 51,
        minUsers: 50,
        maxUsers: null,
        contactOnly: true,
        recommended: false,
    },
};
/**
 * 7-Day Limited Trial — a separate entry point from "Get Started Free".
 *
 * There is no backend subscription system yet, so the trial is a FRONTEND
 * experience only: the start time is kept in this browser (see trialStore) and
 * nothing is enforced server-side. No payment details are collected and
 * nothing converts into a paid plan automatically.
 *
 * The included / locked feature lists on the trial page mirror the Starter vs
 * Pro split from the pricing comparison. `featuresConfirmed` stays false until
 * the business approves the trial scope, so the page labels it a preview.
 */
export const trial = {
    durationDays: 7,
    featuresConfirmed: false,
    /** 'client' → browser-only timer; flip to 'server' once a backend enforces it. */
    enforcement: 'client',
    /** The one existing demo project a trial account can open (E-Commerce Platform). */
    sampleProjectId: 'proj-001',
};
export const contact = {
    salesEmail: 'contact@limberlithe.com',
    supportEmail: 'contact@limberlithe.com',
    billingEmail: 'contact@limberlithe.com',
    phone: '+971 54 767 0055',
    secondPhone: '+971 56 113 0055',
    officeAddress: '301, Rokane G24, Warsan 4, Dubai, United Arab Emirates.',
    confirmationNote: null,
};
export const legal = {
    approved: true,
    reviewStatus: 'Service Delivery & Subscription Policy',
    placeholders: [],
};
/** Clamp a member count into the supported seat range. */
export const clampMembers = (value) => {
    if (!Number.isFinite(value))
        return memberLimits.default;
    return Math.min(memberLimits.max, Math.max(memberLimits.min, Math.round(value)));
};
/**
 * Parse a member count from a URL param / free-text input.
 * Invalid or missing values fall back to `fallback` (defaults to the
 * configured default member count) — never to zero or a negative seat count.
 */
export const normalizeMembers = (raw, fallback = memberLimits.default) => {
    if (raw === null || raw === undefined || raw === '')
        return clampMembers(fallback);
    const parsed = typeof raw === 'number' ? raw : Number.parseInt(raw, 10);
    if (Number.isNaN(parsed))
        return clampMembers(fallback);
    return clampMembers(parsed);
};
/** The rate actually used for the Pro plan (general member rate): approved rate, else the preview placeholder. */
export const getPerMemberMonthlyRate = () => pricing.approvedPricePerMember ?? pricing.previewPricePerMember;
/** The Starter plan preview rate used for discovery display only. */
export const getStarterRate = () => plans.starter.priceMonthly;
/**
 * True when the displayed money figures come from business-approved rates.
 * While false, every surface must label its figures as preview estimates.
 */
export const isPricingConfirmed = () => pricing.pricesConfirmed;
/**
 * Member-based subscription estimate.
 *
 *   Estimated monthly total = price per member × member count
 *
 * An annual figure is only produced once annual billing is approved; until
 * then `annualTotal` is null so no unapproved annual price can be rendered.
 *
 * @typedef {object} MembershipEstimate
 * @property {number} members Member count actually used (clamped into the supported range).
 * @property {number} pricePerMemberMonthly Rate used, per member per month (approved or preview placeholder).
 * @property {number} monthlyTotal pricePerMemberMonthly × members.
 * @property {number | null} annualTotal Annual total — null while annual billing is not approved.
 * @property {boolean} confirmed False → preview estimate built from a placeholder rate.
 */
/** @returns {MembershipEstimate} */
export const estimateMembership = (members) => {
    const seatCount = clampMembers(members);
    const pricePerMemberMonthly = getPerMemberMonthlyRate();
    const monthlyTotal = seatCount * pricePerMemberMonthly;
    const annualTotal = pricing.billingModelConfirmed
        ? Math.round(monthlyTotal * 12 * (1 - (pricing.annualDiscountPercent ?? 0) / 100))
        : null;
    return {
        members: seatCount,
        pricePerMemberMonthly,
        monthlyTotal,
        annualTotal,
        confirmed: isPricingConfirmed(),
    };
};
/**
 * `1234.5` → `$1,234.50`. Callers rendering a preview figure must add their
 * own "estimate" wording — this helper only formats the number.
 */
export const formatAmount = (amount) => {
    const formatted = amount.toLocaleString('en-US', {
        minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
        maximumFractionDigits: 2,
    });
    return `${getCurrencySymbol()}${formatted}`;
};
/**
 * Small extension point: the currency symbol is derived from the configured
 * ISO code so the site never shows a symbol the business did not approve.
 */
const CURRENCY_SYMBOLS = { USD: '$', EUR: '€', GBP: '£', AED: 'AED ' };
export const getCurrencySymbol = () => CURRENCY_SYMBOLS[pricing.currency] ?? '';
