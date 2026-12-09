import React, { useEffect, useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Minus, Plus, Users } from 'lucide-react';
import { site, memberLimits, memberPresets, clampMembers, normalizeMembers, estimateMembership, formatAmount, payments, plans, } from '../../config/siteConfig';
export const MemberPricingSection = ({ id = 'pricing', heading = 'Pricing that scales with your team', supportingText = 'Select a plan and user count, then choose monthly or annual billing.', }) => {
    const uid = useId().replace(/:/g, '');
    const [searchParams, setSearchParams] = useSearchParams();
    const [planId, setPlanId] = useState(() => ['starter', 'teams', 'enterprise'].includes(searchParams.get('plan')) ? searchParams.get('plan') : 'starter');
    const [billing, setBilling] = useState(() => searchParams.get('billing') === 'annual' ? 'annual' : 'monthly');
    const selectedPlan = planId === 'starter' ? plans.starter : planId === 'teams' ? plans.teams : plans.enterprise;
    const initialMax = planId === 'enterprise' ? 250 : selectedPlan.maxUsers;
    const [members, setMembers] = useState(() => {
        const raw = normalizeMembers(searchParams.get('members'), selectedPlan.minUsers);
        return Math.min(initialMax, Math.max(selectedPlan.minUsers, raw));
    });
    const [memberInput, setMemberInput] = useState(() => String(members));
    const [inputError, setInputError] = useState(null);
    const estimate = estimateMembership(members);
    const confirmed = estimate.confirmed;
    const maxUsers = planId === 'enterprise' ? null : selectedPlan.maxUsers;
    const minimumUsers = selectedPlan.minUsers;
    const monthlyTotal = planId === 'starter'
        ? members * plans.starter.priceMonthly
        : planId === 'teams'
            ? members * plans.teams.priceMonthly
            : null;
    const annualTotal = planId === 'starter'
        ? members * plans.starter.annualPrepaid
        : planId === 'teams'
            ? members * plans.teams.annualPrepaid
            : null;
    const displayTotal = billing === 'annual' ? annualTotal : monthlyTotal;
    const displayedPerUser = planId === 'starter'
        ? (billing === 'annual' ? plans.starter.annualMonthlyEquivalent : plans.starter.priceMonthly)
        : planId === 'teams'
            ? (billing === 'annual' ? plans.teams.annualMonthlyEquivalent : plans.teams.priceMonthly)
            : plans.enterprise.annualMonthlyEquivalent;
    // Keep the selection in the URL (replace, no history spam) so the chosen
    // member count survives navigation to checkout and page reloads.
    useEffect(() => {
        const next = new URLSearchParams(searchParams);
        next.set('plan', planId);
        next.set('billing', billing);
        next.set('members', String(members));
        if (next.toString() !== searchParams.toString())
            setSearchParams(next, { replace: true });
    }, [members, planId, billing, searchParams, setSearchParams]);
    const applyMembers = (value) => {
        const upper = maxUsers ?? 250;
        const clamped = Math.min(upper, Math.max(minimumUsers, Math.round(value)));
        setMembers(clamped);
        setMemberInput(String(clamped));
        setInputError(null);
    };
    const selectPlan = (nextPlan) => {
        setPlanId(nextPlan);
        const next = nextPlan === 'starter' ? plans.starter : nextPlan === 'teams' ? plans.teams : plans.enterprise;
        if (nextPlan === 'enterprise') setBilling('annual');
        const nextMembers = Math.min(next.maxUsers ?? 250, Math.max(next.minUsers, members));
        setMembers(nextMembers);
        setMemberInput(String(nextMembers));
        setInputError(null);
    };
    const handleInput = (raw) => {
        setMemberInput(raw);
        if (raw.trim() === '') {
            setInputError(`Enter the number of team members (${memberLimits.min}–${memberLimits.max}).`);
            return;
        }
        const parsed = Number.parseInt(raw, 10);
        if (Number.isNaN(parsed)) {
            setInputError('Enter a valid number of members.');
            return;
        }
        if (parsed < minimumUsers) {
            setInputError(`Minimum is ${minimumUsers.toLocaleString('en-US')} members.`);
            return;
        }
        if (maxUsers && parsed > maxUsers) {
            setInputError(`Maximum is ${maxUsers.toLocaleString('en-US')} members.`);
            return;
        }
        setInputError(null);
        setMembers(parsed);
    };
    const handleBlur = () => {
        const parsed = Number.parseInt(memberInput, 10);
        applyMembers(Number.isNaN(parsed) ? members : parsed);
    };
    const checkoutHref = `/checkout?plan=${planId}&billing=${billing}&members=${members}`;
    return (<section id={id} className="py-16 sm:py-24 scroll-mt-20 bg-[#f8fafc] border-y border-[#e2e5ea]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center mb-10">
          <span className="text-xs font-bold uppercase tracking-wider text-[#0d9488]">
            Pricing
          </span>
          <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight">
            {heading}
          </h2>
          <p className="mt-3 text-[#4b5563] leading-relaxed">{supportingText}</p>
        </div>


        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          {/* ---------------- Member count selector ---------------- */}
          <div className="lg:col-span-3 card p-5 sm:p-7">
            <div>
              <span className="input-label">Selected plan</span>
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
                {['starter', 'teams', 'enterprise'].map((id) => {
                  const option = id === 'starter' ? plans.starter : id === 'teams' ? plans.teams : plans.enterprise;
                  return (<button key={id} type="button" onClick={() => selectPlan(id)} aria-pressed={planId === id} className={`rounded-xl border px-3 py-3 text-left ${planId === id ? 'border-[#0d9488] bg-[#f0fdfa]' : 'border-[#e2e5ea] bg-white'}`}>
                    <span className="block text-sm font-bold text-[#1a1d23]">{option.name}</span>
                    <span className="mt-1 block text-xs text-[#4b5563]">{id === 'enterprise' ? 'Annual billing only' : `AED ${option.priceMonthly} / month`}</span>
                  </button>);
                })}
              </div>
            </div>
            <div className="divider" />
            <div>
              <label htmlFor={`${uid}-members`} className="block text-base font-bold text-[#1a1d23] tracking-tight">
                How many team members do you need?
              </label>
              <p className="mt-1 text-sm text-[#4b5563]">
                Choose between {memberLimits.min.toLocaleString('en-US')} and{' '}
                {memberLimits.max.toLocaleString('en-US')} members — the estimate updates as you
                type or drag.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <button type="button" className="w-10 h-10 rounded-xl border border-[#e2e5ea] bg-white text-[#4b5563] hover:border-[#0d9488] hover:text-[#0f766e] inline-flex items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-[#0d9488]/30" aria-label="Remove one member" onClick={() => applyMembers(members - 1)} disabled={members <= minimumUsers}>
                    <Minus className="w-4 h-4"/>
                  </button>
                  <input id={`${uid}-members`} type="number" inputMode="numeric" min={minimumUsers} max={maxUsers ?? 250} step={1} value={memberInput} onChange={(event) => handleInput(event.target.value)} onBlur={handleBlur} aria-describedby={inputError ? `${uid}-members-error` : `${uid}-members-help`} aria-invalid={inputError ? true : undefined} className="input w-28 text-center text-lg font-extrabold py-2.5"/>
                  <button type="button" className="w-10 h-10 rounded-xl border border-[#e2e5ea] bg-white text-[#4b5563] hover:border-[#0d9488] hover:text-[#0f766e] inline-flex items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-[#0d9488]/30" aria-label="Add one member" onClick={() => applyMembers(members + 1)} disabled={maxUsers ? members >= maxUsers : false}>
                    <Plus className="w-4 h-4"/>
                  </button>
                  <span className="text-sm font-semibold text-[#4b5563]">members</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {memberPresets.map((preset) => (<button key={preset} type="button" aria-pressed={members === preset} onClick={() => applyMembers(preset)} className={`btn-xs border transition-colors ${members === preset
                ? 'border-[#0d9488] bg-[#ccfbf1] text-[#0f766e] font-bold'
                : 'border-[#e2e5ea] bg-white text-[#4b5563] hover:border-[#cbd5e1]'}`}>
                      {preset}
                    </button>))}
                </div>
              </div>

              {inputError ? (<p id={`${uid}-members-error`} role="alert" className="mt-2.5 text-sm font-semibold text-[#b91c1c]">
                  {inputError}
                </p>) : null}

              <input type="range" min={minimumUsers} max={maxUsers ?? 250} step={1} value={members} onChange={(event) => applyMembers(Number(event.target.value))} aria-label="Number of team members" aria-valuemin={minimumUsers} aria-valuemax={maxUsers ?? 250} aria-valuenow={members} aria-valuetext={`${members} members`} className="mt-5 w-full accent-[#0d9488] cursor-pointer"/>
              <div className="mt-1.5 flex items-center justify-between text-xs text-[#9ca3af]">
                <span>{memberLimits.min.toLocaleString('en-US')} members</span>
                <span>{memberLimits.max.toLocaleString('en-US')} members</span>
              </div>
              <p id={`${uid}-members-help`} className="sr-only">
                Enter the number of members to include in your workspace, from{' '}
                {memberLimits.min} to {memberLimits.max}.
              </p>
            </div>

            <div className="divider"/>

            {/* ---------------- Billing period ---------------- */}
            <div>
              <span className="input-label">Billing period</span>
              {planId === 'enterprise' ? (
                <p className="text-sm text-[#4b5563]"><span className="font-semibold text-[#1a1d23]">Annual billing only.</span> Starting from AED 51 per user per month, billed annually. Custom quotation required.</p>
              ) : (
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => setBilling('monthly')} aria-pressed={billing === 'monthly'} className={`btn-sm ${billing === 'monthly' ? 'bg-[#0d9488] text-white' : 'border border-[#e2e5ea] bg-white text-[#4b5563]'}`}>Monthly</button>
                  <button type="button" onClick={() => setBilling('annual')} aria-pressed={billing === 'annual'} className={`btn-sm ${billing === 'annual' ? 'bg-[#0d9488] text-white' : 'border border-[#e2e5ea] bg-white text-[#4b5563]'}`}>Annual prepaid</button>
                </div>
              )}
            </div>

            <div className="divider"/>

            <div className="rounded-xl border border-[#e2e5ea] bg-[#f8fafc] px-4 py-3.5">
              <p className="text-sm text-[#4b5563] leading-relaxed">
                <span className="font-bold text-[#1a1d23]">Seat limits:</span>{' '}
                {selectedPlan.name} supports {minimumUsers}–{maxUsers ?? 'no fixed maximum'} users.
              </p>
            </div>
          </div>

          {/* ---------------- Live estimate summary ---------------- */}
          <aside className="lg:col-span-2" aria-labelledby={`${uid}-summary-heading`}>
            <div className="rounded-2xl border border-[#1e293b] p-5 sm:p-6 lg:sticky lg:top-24 shadow-fe-xl" style={{ background: 'linear-gradient(160deg, #0f172a 0%, #1e293b 100%)' }}>
              <div className="flex items-center justify-between gap-3">
                <h3 id={`${uid}-summary-heading`} className="text-xs font-bold uppercase tracking-wider text-[#5eead4]">
                  Estimated monthly total
                </h3>
                <span className={`badge text-[10px] ${confirmed ? 'badge-green' : 'badge-amber'}`}>
                  Approved prices
                </span>
              </div>

              <div className="mt-4 flex items-baseline gap-2 flex-wrap">
                <span className="text-4xl font-extrabold tracking-tight text-white">
                  {planId === 'enterprise' ? 'Custom quotation' : formatAmount(displayTotal)}
                </span>
                {planId !== 'enterprise' && <span className="text-sm font-semibold text-slate-300">{billing === 'annual' ? '/ year' : '/ month'}</span>}
              </div>
              <p className="mt-1.5 text-sm text-slate-400">
                {planId === 'enterprise' ? 'Starting from AED 51 per user per month, billed annually' : `${formatAmount(displayedPerUser)} per user / ${billing === 'annual' ? 'month equivalent' : 'month'} × ${members} users`}
              </p>

              <dl className="mt-5 space-y-2.5 text-sm border-t border-white/10 pt-4">
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-slate-400">Members</dt>
                  <dd className="font-semibold text-white text-right">{estimate.members}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-slate-400">Plan</dt>
                  <dd className="font-semibold text-white text-right">{selectedPlan.name}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-slate-400">Price per member</dt>
                  <dd className="font-semibold text-white text-right">
                    {planId === 'enterprise' ? 'From AED 51 / month' : `${formatAmount(displayedPerUser)} / ${billing === 'annual' ? 'month equivalent' : 'month'}`}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-slate-400">Billing</dt>
                  <dd className="font-semibold text-white text-right">{planId === 'enterprise' ? 'Annual only' : billing === 'annual' ? 'Annual prepaid' : 'Monthly'}</dd>
                </div>
                {planId !== 'enterprise' && billing === 'annual' && <div className="flex items-start justify-between gap-3"><dt className="text-slate-400">Annual prepaid</dt><dd className="font-semibold text-white text-right">{formatAmount(displayTotal)}</dd></div>}
              </dl>

              <div className="mt-4 rounded-xl bg-white/5 border border-white/10 px-3.5 py-3 flex items-start gap-2.5">
                <Users className="w-4 h-4 text-[#5eead4] flex-shrink-0 mt-0.5" aria-hidden="true"/>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {site.name} pricing is member-based — change the seat count and this total
                  recalculates immediately.
                </p>
              </div>

              <Link to={checkoutHref} className="btn-lg w-full mt-5 justify-center bg-[#0d9488] text-white hover:bg-[#0f766e] font-bold inline-flex items-center gap-2 rounded-xl transition-all focus:outline-none focus:ring-2 focus:ring-[#2dd4bf] focus:ring-offset-2 focus:ring-offset-[#0f172a]">
                Continue
                <ArrowRight className="w-4 h-4"/>
              </Link>

              <p className="mt-3 text-xs text-slate-400 leading-relaxed text-center">
                {confirmed ? 'No payment is taken until checkout is activated.' : 'Approved plan pricing.'}
              </p>
              <p className="mt-2 text-xs text-slate-400 leading-relaxed text-center">
                {payments.notice}
              </p>
            </div>
          </aside>
        </div>
      </div>
    </section>);
};
export default MemberPricingSection;
