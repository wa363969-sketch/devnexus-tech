import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, Mail, MessageSquare, Lock, Globe2 } from 'lucide-react';
import BrandLogo from './BrandLogo';
import { COMPANY } from '../data/companyData';

import { trackConversionEvent } from '../lib/analytics';

const CURRENT_YEAR = new Date().getFullYear();

export default function Footer() {
  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  return (
    <footer className="bg-slate-100 dark:bg-navy-950 border-t border-slate-200 dark:border-slate-800/80 text-slate-600 dark:text-slate-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 sm:gap-10 pb-12 border-b border-slate-200 dark:border-slate-800/80">
          <div className="sm:col-span-2 lg:col-span-5 space-y-4">
            <BrandLogo />
            <p className="text-sm leading-relaxed max-w-md text-slate-600 dark:text-slate-400">
              {COMPANY.tagline} {COMPANY.slogan} An independent software development &amp; AI automation studio led by{' '}
              {COMPANY.founder.name}, serving startups, SMBs, and entrepreneurs across the US, UK, Canada, Europe, and Pakistan.
            </p>
            <div className="inline-flex items-center gap-2 text-xs font-mono text-sky-700 dark:text-electric-400 bg-sky-500/10 border border-sky-500/20 px-3 py-1.5 rounded-full">
              <Globe2 className="w-3.5 h-3.5 shrink-0" />
              <span>US • UK • Canada • Europe • Pakistan</span>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-2.5">
            <h4 className="text-xs font-mono uppercase tracking-wider font-bold text-slate-900 dark:text-white">
              Company
            </h4>
            <ul className="space-y-1 text-sm">
              <li><Link to="/" className="inline-flex items-center min-h-[38px] hover:text-sky-600 dark:hover:text-electric-400">Home</Link></li>
              <li><Link to="/about" className="inline-flex items-center min-h-[38px] hover:text-sky-600 dark:hover:text-electric-400">About Us</Link></li>
              <li><Link to="/services" className="inline-flex items-center min-h-[38px] hover:text-sky-600 dark:hover:text-electric-400">Services</Link></li>
              <li><Link to="/portfolio" className="inline-flex items-center min-h-[38px] hover:text-sky-600 dark:hover:text-electric-400">Portfolio</Link></li>
              <li><Link to="/insights" className="inline-flex items-center min-h-[38px] hover:text-sky-600 dark:hover:text-electric-400">Knowledge Hub</Link></li>
              <li><Link to="/faq" className="inline-flex items-center min-h-[38px] hover:text-sky-600 dark:hover:text-electric-400">FAQ &amp; Answers</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-2 space-y-2.5">
            <h4 className="text-xs font-mono uppercase tracking-wider font-bold text-slate-900 dark:text-white">
              Platform
            </h4>
            <ul className="space-y-1 text-sm">
              <li><Link to="/start-project" className="inline-flex items-center min-h-[38px] hover:text-sky-600 dark:hover:text-electric-400">Start a Project</Link></li>
              <li><Link to="/technologies" className="inline-flex items-center min-h-[38px] hover:text-sky-600 dark:hover:text-electric-400">Technologies</Link></li>
              <li><Link to="/contact" className="inline-flex items-center min-h-[38px] hover:text-sky-600 dark:hover:text-electric-400">Contact Us</Link></li>
              <li><Link to="/login" className="inline-flex items-center min-h-[38px] hover:text-sky-600 dark:hover:text-electric-400">Client Sign In</Link></li>
              <li><Link to="/dashboard" className="inline-flex items-center min-h-[38px] hover:text-sky-600 dark:hover:text-electric-400">Client Portal</Link></li>
            </ul>
          </div>

          <div className="sm:col-span-2 lg:col-span-3 space-y-4">
            <h4 className="text-xs font-mono uppercase tracking-wider font-bold text-slate-900 dark:text-white">
              Connect &amp; Governance
            </h4>
            <div className="flex flex-wrap gap-2.5">
              <a
                href={`mailto:${COMPANY.contact.directEmail}`}
                onClick={() => trackConversionEvent('email_click', 'footer_email')}
                className="inline-flex items-center gap-2 px-3.5 min-h-[42px] rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 text-xs font-medium hover:border-sky-500/40"
              >
                <Mail className="w-3.5 h-3.5 text-sky-600 dark:text-electric-400" />
                <span>Email</span>
              </a>
              <a
                href={COMPANY.contact.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackConversionEvent('whatsapp_click', 'footer_whatsapp')}
                className="inline-flex items-center gap-2 px-3.5 min-h-[42px] rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 text-xs font-medium hover:border-emerald-500/40"
              >
                <MessageSquare className="w-3.5 h-3.5 text-emerald-500" />
                <span>WhatsApp</span>
              </a>
            </div>
            <div className="flex flex-col gap-1 text-xs font-mono pt-1">
              <Link to="/legal/privacy" className="inline-flex items-center min-h-[36px] hover:text-sky-600 dark:hover:text-electric-400">
                Privacy Policy &amp; NDA Standards
              </Link>
              <Link to="/legal/terms" className="inline-flex items-center min-h-[36px] hover:text-sky-600 dark:hover:text-electric-400">
                Terms of Service &amp; IP Ownership
              </Link>
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 min-h-[36px] text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <Lock className="w-3 h-3" />
                <span>Admin Console</span>
              </Link>
            </div>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono">
          <p className="text-center sm:text-left">© {CURRENT_YEAR} DevNexus Tech. {COMPANY.tagline} {COMPANY.slogan}</p>
          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 hover:border-sky-500/40 text-slate-700 dark:text-slate-300 cursor-pointer"
          >
            <span>Back to Top</span>
            <ArrowUp className="w-3.5 h-3.5 text-sky-600 dark:text-electric-400" />
          </button>
        </div>
      </div>
    </footer>
  );
}
