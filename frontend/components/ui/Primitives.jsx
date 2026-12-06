'use client';

import { AlertTriangle, Info, ShieldAlert } from 'lucide-react';

export function Button({
  children,
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full font-semibold text-sm transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-[#64FFDA] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
  const variants = {
    primary: 'bg-[#64FFDA] text-[#0A192F] hover:opacity-90',
    secondary: 'bg-[#172A45] text-[#E6F1FF] border border-[#8892B0]/30 hover:border-[#64FFDA]/60',
    ghost: 'bg-transparent text-[#8892B0] hover:text-[#E6F1FF]',
    danger: 'bg-red-500/20 text-red-200 border border-red-400/40 hover:bg-red-500/30',
  };

  return (
    <button type={type} className={`${base} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function Card({ children, className = '', ...props }) {
  return (
    <div
      className={`bg-[#172A45] rounded-[16px] p-4 border border-[#8892B0]/15 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function Chip({ active, children, className = '', ...props }) {
  return (
    <button
      type="button"
      className={`min-h-[44px] px-4 rounded-full text-sm font-medium transition-colors cursor-pointer ${
        active
          ? 'bg-[#64FFDA] text-[#0A192F]'
          : 'bg-[#172A45] text-[#8892B0] border border-[#8892B0]/25 hover:text-[#E6F1FF]'
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function StatPill({ label, value }) {
  return (
    <div className="bg-[#0A192F]/70 rounded-xl px-3 py-2 border border-[#8892B0]/15">
      <div className="text-xs text-[#8892B0]">{label}</div>
      <div className="text-sm font-semibold text-[#E6F1FF]">{value}</div>
    </div>
  );
}

export function WarningBanner({ severity = 'medium', title, source, age }) {
  const styles = {
    high: 'bg-red-500/15 border-red-400/40 text-red-200',
    medium: 'bg-amber-500/15 border-amber-400/40 text-amber-200',
    low: 'bg-[#172A45] border-[#64FFDA]/30 text-[#E6F1FF]',
  };
  const Icon = severity === 'high' ? ShieldAlert : severity === 'medium' ? AlertTriangle : Info;

  return (
    <div className={`rounded-[16px] p-3.5 border flex items-start gap-3 ${styles[severity] || styles.low}`}>
      <Icon className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-snug">{title}</p>
        {(source || age) && (
          <p className="text-xs opacity-80 mt-1">
            {source ? `Source: ${source}` : ''}
            {source && age ? ' • ' : ''}
            {age ? age : ''}
          </p>
        )}
      </div>
    </div>
  );
}

export function SwitchRow({ label, description, checked, onChange }) {
  return (
    <label className="flex items-center justify-between gap-4 min-h-[44px] py-2 cursor-pointer">
      <div>
        <div className="text-sm font-medium text-[#E6F1FF]">{label}</div>
        {description && <div className="text-xs text-[#8892B0]">{description}</div>}
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-5 h-5 accent-[#64FFDA] rounded cursor-pointer"
      />
    </label>
  );
}
