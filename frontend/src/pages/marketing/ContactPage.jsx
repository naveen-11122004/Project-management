import React from 'react';
import { Mail, Phone, Clock } from 'lucide-react';

const sla = [
 ['Priority 1 — Critical','Complete outage, or no user can log in or open active workspaces','4 hours','12 hours','1 hour','4 hours','15 minutes','1–2 hours'],
 ['Priority 2 — High','Core workflow, checkout or file sync failure affecting daily operations','8 business hours','3 business days','4 business hours','1 business day','2 hours','6–12 hours'],
 ['Priority 3 — Medium','Partial feature degradation or intermittent errors with a workaround','1 business day','5 business days','8 business hours','3 business days','4 hours','2 business days'],
 ['Priority 4 — Low','Minor UI defects, account questions and usage guidance','2 business days','10 business days','1 business day','5 business days','1 business day','4 working days'],
 ['Priority 5 — Planned / Inquiry','Enhancement suggestions, feedback and roadmap questions','3 business days','Reviewed for future release','2 business days','Reviewed for future release','2 business days','Reviewed for future release'],
];
export const ContactPage = () => (<div className="bg-white">
  <section className="bg-[#f8fafc] border-b border-[#e2e5ea]"><div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14"><span className="text-xs font-bold uppercase tracking-wider text-[#0d9488]">Support</span><h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold">Limber Lithe Support</h1><p className="mt-4 text-[#4b5563]">For assistance, cancellation or refund queries, contact <a className="font-semibold text-[#0f766e] underline" href="mailto:contact@limberlithe.com">contact@limberlithe.com</a>.</p></div></section>
  <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
      <div className="card p-5"><div className="flex items-center gap-2"><Mail className="w-5 h-5 text-[#0d9488]"/><h2 className="font-bold">General support</h2></div><a className="mt-3 block text-sm text-[#0f766e] underline" href="mailto:contact@limberlithe.com">contact@limberlithe.com</a></div>
      <div className="card p-5"><div className="flex items-center gap-2"><Phone className="w-5 h-5 text-[#0d9488]"/><h2 className="font-bold">PM Enterprise escalation</h2></div><p className="mt-3 text-sm"><a className="text-[#0f766e]" href="tel:+971547670055">+971 54 767 0055</a><br/><a className="text-[#0f766e]" href="tel:+971561130055">+971 56 113 0055</a></p></div>
      <div className="card p-5"><div className="flex items-center gap-2"><Clock className="w-5 h-5 text-[#0d9488]"/><h2 className="font-bold">Support hours</h2></div><p className="mt-3 text-sm text-[#4b5563]">Priority 1: 24/7 on all plans.</p></div>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
      <div className="card p-5"><h2 className="font-bold">PM Starter</h2><p className="mt-2 text-sm text-[#4b5563]">Email support. 99.5% uptime target.</p><p className="mt-2 text-sm text-[#4b5563]">Priorities 2–5: Monday to Friday, 9:00 AM to 6:00 PM GST.</p></div>
      <div className="card p-5"><h2 className="font-bold">PM Teams</h2><p className="mt-2 text-sm text-[#4b5563]">Email and chat support. 99.7% uptime target.</p><p className="mt-2 text-sm text-[#4b5563]">Priorities 2–5: Monday to Saturday, 7:00 AM to 9:00 PM GST.</p></div>
      <div className="card p-5"><h2 className="font-bold">PM Enterprise</h2><p className="mt-2 text-sm text-[#4b5563]">Priority routing, phone and WhatsApp escalation, and a named account manager. 99.9% uptime target.</p><p className="mt-2 text-sm text-[#4b5563]">Priorities 2–5: Monday to Saturday, 7:00 AM to 9:00 PM GST.</p></div>
    </div>
    <div><h2 className="text-2xl font-bold">Support response and resolution targets</h2><p className="mt-2 text-sm text-[#4b5563]">Response times are measured from when a ticket is logged. Resolution means restoration of service or an agreed workaround.</p><div className="mt-5 overflow-x-auto"><table className="w-full text-sm border-collapse"><thead><tr className="bg-[#f8fafc]"><th className="text-left p-3 border">Priority</th><th className="text-left p-3 border">Impact</th><th className="text-left p-3 border">Starter response / resolution</th><th className="text-left p-3 border">Teams response / resolution</th><th className="text-left p-3 border">Enterprise response / resolution</th></tr></thead><tbody>{sla.map(row => <tr key={row[0]}><td className="p-3 border font-bold">{row[0]}</td><td className="p-3 border">{row[1]}</td><td className="p-3 border">{row[2]} / {row[3]}</td><td className="p-3 border">{row[4]} / {row[5]}</td><td className="p-3 border">{row[6]} / {row[7]}</td></tr>)}</tbody></table></div></div>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5"><div className="card p-5"><h2 className="font-bold">Scheduled maintenance</h2><p className="mt-2 text-sm text-[#4b5563]">Scheduled maintenance takes place Tuesday from 7:00 AM to 8:00 AM GST. Disruptive maintenance is announced in advance.</p><p className="mt-2 text-sm text-[#4b5563]">Excluded: third-party payment gateway or cloud provider outages, internet or telecom disruptions, client-side network issues, unauthorised misuse and force majeure events.</p></div><div className="card p-5"><h2 className="font-bold">Service credits</h2><p className="mt-2 text-sm text-[#4b5563]">Request a credit on the next invoice within 30 days: 5% if monthly availability is below target, 10% below 99.0%, or 25% below 98.0%. Credits are the sole remedy for missed availability targets.</p></div></div>
    <div className="card p-5"><h2 className="font-bold">Fair use and suspension</h2><p className="mt-2 text-sm text-[#4b5563]">Storage, automation and API limits apply as specified in the plan. Limber Lithe may suspend an account for non-payment after 7 days notice or immediately for unlawful use or security threats. Data is kept for 30 days after suspension.</p></div>
  </section>
</div>);
export default ContactPage;

