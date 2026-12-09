import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  Building,
  KeyRound,
  CheckCircle2,
  Lock,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  UserCheck,
  AlertCircle,
  Sparkles } from
'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useSSOStore } from '../../store/ssoStore';


import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { getDashboardPath } from '../../utils/roleUtils';








export const SSOModal = ({
  provider,
  isOpen,
  onClose,
  defaultEmail = ''
}) => {
  const navigate = useNavigate();
  const { isLoading } = useAuthStore();
  const { settings } = useSSOStore();

  const [authStep, setAuthStep] = useState('SELECT');
  const [stepMessage, setStepMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState(null);

  if (!isOpen || !provider) return null;

  const currentProviderConfig = settings.providers[provider] || { name: 'Microsoft Entra ID', protocol: 'OIDC' };

  return (/*#__PURE__*/
    React.createElement("div", { className: "fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in" }, /*#__PURE__*/
    React.createElement("div", {
      className: "w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] animate-scale-in",
      onClick: (e) => e.stopPropagation() }, /*#__PURE__*/


    React.createElement("div", { className: "px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-b from-slate-50/80 to-white" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-3" },
    provider === 'google' && /*#__PURE__*/
    React.createElement("div", { className: "w-10 h-10 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-center" }, /*#__PURE__*/
    React.createElement("svg", { className: "w-5 h-5", viewBox: "0 0 24 24" }, /*#__PURE__*/
    React.createElement("path", {
      fill: "#4285F4",
      d: "M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" }
    ), /*#__PURE__*/
    React.createElement("path", {
      fill: "#34A853",
      d: "M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" }
    ), /*#__PURE__*/
    React.createElement("path", {
      fill: "#FBBC05",
      d: "M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" }
    ), /*#__PURE__*/
    React.createElement("path", {
      fill: "#EA4335",
      d: "M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" }
    )
    )
    ),


    provider === 'microsoft' && /*#__PURE__*/
    React.createElement("div", { className: "w-10 h-10 rounded-2xl bg-[#0078d4]/10 border border-[#0078d4]/20 flex items-center justify-center" }, /*#__PURE__*/
    React.createElement("div", { className: "grid grid-cols-2 gap-0.5 w-5 h-5" }, /*#__PURE__*/
    React.createElement("span", { className: "bg-[#f25022] rounded-[1px]" }), /*#__PURE__*/
    React.createElement("span", { className: "bg-[#7fba00] rounded-[1px]" }), /*#__PURE__*/
    React.createElement("span", { className: "bg-[#00a4ef] rounded-[1px]" }), /*#__PURE__*/
    React.createElement("span", { className: "bg-[#ffb900] rounded-[1px]" })
    )
    ),


    (provider === 'okta' || provider === 'saml') && /*#__PURE__*/
    React.createElement("div", { className: "w-10 h-10 rounded-2xl bg-[#00297a]/10 border border-[#00297a]/20 flex items-center justify-center text-[#00297a]" }, /*#__PURE__*/
    React.createElement(ShieldCheck, { className: "w-5 h-5 text-[#00297a]" })
    ), /*#__PURE__*/


    React.createElement("div", null, /*#__PURE__*/
    React.createElement("div", { className: "text-base font-bold text-slate-900 leading-tight" },
    currentProviderConfig.name
    ), /*#__PURE__*/
    React.createElement("div", { className: "text-xs text-slate-500 flex items-center gap-1.5 mt-0.5" }, /*#__PURE__*/
    React.createElement("span", { className: "inline-block w-1.5 h-1.5 rounded-full bg-emerald-500" }), /*#__PURE__*/
    React.createElement("span", null, "Verified Enterprise Identity Provider (", currentProviderConfig.protocol, ")")
    )
    )
    ), /*#__PURE__*/

    React.createElement("button", {
      type: "button",
      onClick: onClose,
      disabled: authStep === 'AUTHENTICATING',
      className: "w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors" }, /*#__PURE__*/

    React.createElement(X, { className: "w-5 h-5" })
    )
    ), /*#__PURE__*/


    React.createElement("div", { className: "p-6 overflow-y-auto" },
    authStep === 'AUTHENTICATING' && /*#__PURE__*/
    React.createElement("div", { className: "py-12 flex flex-col items-center justify-center text-center space-y-4" }, /*#__PURE__*/
    React.createElement("div", { className: "relative" }, /*#__PURE__*/
    React.createElement("div", { className: "w-16 h-16 rounded-3xl bg-blue-50 border-2 border-blue-200 flex items-center justify-center text-blue-600 animate-pulse" }, /*#__PURE__*/
    React.createElement(Lock, { className: "w-7 h-7" })
    ), /*#__PURE__*/
    React.createElement("div", { className: "absolute -inset-1 rounded-3xl border-2 border-blue-600 border-t-transparent animate-spin" })
    ), /*#__PURE__*/
    React.createElement("div", null, /*#__PURE__*/
    React.createElement("h3", { className: "text-base font-bold text-slate-900" }, "Authenticating with Enterprise IdP"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500 mt-1 max-w-xs" }, stepMessage)
    ), /*#__PURE__*/
    React.createElement("div", { className: "px-3 py-1.5 rounded-full bg-slate-100 text-[11px] font-mono text-slate-600" }, "Protocol: ",
    currentProviderConfig.protocol, " · TLS 1.3"
    )
    ),


    authStep === 'SUCCESS' && /*#__PURE__*/
    React.createElement("div", { className: "py-10 flex flex-col items-center justify-center text-center space-y-3" }, /*#__PURE__*/
    React.createElement("div", { className: "w-16 h-16 rounded-3xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center" }, /*#__PURE__*/
    React.createElement(CheckCircle2, { className: "w-8 h-8" })
    ), /*#__PURE__*/
    React.createElement("h3", { className: "text-base font-bold text-slate-900" }, "SSO Assertion Verified"), /*#__PURE__*/
    React.createElement("p", { className: "text-xs text-slate-500" }, "Redirecting to your dashboard...")
    ),


    authStep === 'ERROR' && /*#__PURE__*/
    React.createElement("div", { className: "py-6 space-y-4" }, /*#__PURE__*/
    React.createElement("div", { className: "p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-rose-800" }, /*#__PURE__*/
    React.createElement(AlertCircle, { className: "w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" }), /*#__PURE__*/
    React.createElement("div", { className: "text-xs space-y-1" }, /*#__PURE__*/
    React.createElement("div", { className: "font-bold" }, "Authentication Refused"), /*#__PURE__*/
    React.createElement("div", { className: "text-rose-700" }, errorMessage)
    )
    ), /*#__PURE__*/

    React.createElement("div", { className: "flex justify-end gap-2 pt-2" }, /*#__PURE__*/
    React.createElement("button", {
      type: "button",
      className: "btn-secondary btn-sm",
      onClick: () => setAuthStep('SELECT') },
    "Try Again"

    ), /*#__PURE__*/
    React.createElement("button", { type: "button", className: "btn-primary btn-sm", onClick: onClose }, "Back to Sign In"

    )
    )
    ),


    authStep === 'SELECT' && /*#__PURE__*/
    React.createElement("div", { className: "space-y-5" },
    provider === 'microsoft' && typeof window !== 'undefined' && window.location.hostname === 'localhost' && window.location.port !== '5185' && /*#__PURE__*/
    React.createElement("div", { className: "p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex flex-col gap-2" },
      React.createElement("div", { className: "flex items-center gap-2 text-xs font-bold text-amber-950" },
        React.createElement(AlertCircle, { className: "w-4 h-4 text-amber-600 shrink-0" }),
        React.createElement("span", null, `Port Mismatch: Currently on port ${window.location.port || '80'}`)
      ),
      React.createElement("p", { className: "text-[11px] text-amber-800 leading-relaxed" },
        "Microsoft Entra ID is registered for port 5185. To complete Microsoft login without pop-up errors, please switch to port 5185."
      ),
      React.createElement("button", {
        type: "button",
        onClick: () => {
          const targetUrl = window.location.href.replace(':' + window.location.port, ':5185');
          window.location.href = targetUrl;
        },
        className: "btn-secondary text-xs py-1.5 px-3 bg-white border-amber-300 hover:bg-amber-100 text-amber-900 font-bold self-start cursor-pointer shadow-2xs"
      },
        React.createElement("span", null, "Switch to http://localhost:5185/login →")
      )
    ),
    provider === 'microsoft' && /*#__PURE__*/
    React.createElement("div", { className: "p-4 rounded-2xl bg-sky-50/70 border border-sky-200/60 flex flex-col gap-3 shadow-2xs" },
      React.createElement("div", { className: "flex items-center gap-2 text-xs font-bold text-sky-950" },
        React.createElement(Sparkles, { className: "w-4 h-4 text-sky-600" }),
        React.createElement("span", null, "Official Microsoft Entra ID Authentication")
      ),
      React.createElement("p", { className: "text-[11px] text-slate-600 leading-relaxed" },
        "Sign in securely with your organization's Microsoft account using OAuth 2.0 PKCE."
      ),
      React.createElement("div", { className: "flex flex-col sm:flex-row gap-2" },
        React.createElement("button", {
          type: "button",
          disabled: isLoading || authStep === 'AUTHENTICATING',
          onClick: async () => {
            setAuthStep('AUTHENTICATING');
            setStepMessage('Connecting to Microsoft Entra ID...');
            try {
              const res = await useAuthStore.getState().loginWithMicrosoft();
              if (res.success && res.role) {
                setAuthStep('SUCCESS');
                toast.success('Successfully authenticated with Microsoft Entra ID!');
                setTimeout(() => {
                  onClose();
                  navigate(getDashboardPath(res.role));
                }, 600);
              } else {
                setAuthStep('ERROR');
                setErrorMessage(res.error || 'Microsoft authentication failed.');
              }
            } catch (err) {
              setAuthStep('ERROR');
              setErrorMessage(err?.message || 'Microsoft login failed.');
            }
          },
          className: "btn-primary flex-1 justify-center py-2.5 text-xs bg-[#0078d4] hover:bg-[#006cbd] text-white shadow-xs cursor-pointer font-bold"
        },
          React.createElement("span", null, "Sign in with Microsoft"),
          React.createElement(ArrowRight, { className: "w-3.5 h-3.5" })
        ),
        React.createElement("button", {
          type: "button",
          disabled: isLoading || authStep === 'AUTHENTICATING',
          onClick: async () => {
            setAuthStep('AUTHENTICATING');
            setStepMessage('Redirecting to Microsoft login...');
            await useAuthStore.getState().loginWithMicrosoftRedirect();
          },
          className: "btn-secondary text-[11px] py-2 px-3 justify-center cursor-pointer text-slate-700"
        },
          React.createElement("span", null, "Redirect Mode")
        )
      )
    ), /*#__PURE__*/



    React.createElement("div", { className: "pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400" }, /*#__PURE__*/
    React.createElement("div", { className: "flex items-center gap-1.5" }, /*#__PURE__*/
    React.createElement(ShieldCheck, { className: "w-3.5 h-3.5 text-emerald-600" }), /*#__PURE__*/
    React.createElement("span", null, "SAML 2.0 / OIDC 1.0 Compliant")
    ), /*#__PURE__*/
    React.createElement("div", null, "Tenant: ", currentProviderConfig.tenantId || 'Invictus-Tec')
    )
    )

    )
    )
    ));

};