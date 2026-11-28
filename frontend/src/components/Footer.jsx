import React from "react";
import { Link } from "react-router-dom";
import { Compass, ArrowRight } from "lucide-react";

const LinkedinIcon = () => (
    <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
);

const TwitterIcon = () => (
    <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
);

const YoutubeIcon = () => (
    <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
);

export const Footer = () => {
    return (
        <footer className="bg-white dark:bg-slate-900 border-t border-slate-200/90 dark:border-slate-800 pt-8 pb-6 text-slate-500 dark:text-slate-400 text-xs">
            <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-[1.83fr_1fr_1.05fr_1.26fr_1.42fr] gap-8 lg:gap-6 pb-8 border-b border-slate-200/80 dark:border-slate-800 text-left">
                    <div className="sm:col-span-2 md:col-span-4 lg:col-span-1 text-left">
                        <Link to="/" className="flex items-center gap-2.5 mb-3.5 group w-fit">
                            <div className="w-9 h-9 rounded-xl bg-[#1D68FE] flex items-center justify-center shadow-md shadow-blue-500/20 group-hover:scale-105 transition-transform">
                                <Compass className="w-5 h-5 text-white transform -rotate-45" />
                            </div>
                            <span className="font-extrabold text-xl tracking-tight text-[#022456] dark:text-white font-heading">OpsPilot</span>
                        </Link>
                        <p className="text-slate-500 dark:text-slate-400 text-[12px] leading-relaxed mb-5 max-w-[240px]">
                            Multi-business service management platform for a smarter tomorrow.
                        </p>
                        <div className="flex items-center gap-2.5 text-[#1D68FE] dark:text-blue-400">
                            <a href="https://linkedin.com" target="_blank" rel="noreferrer" aria-label="LinkedIn" className="w-8 h-8 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center justify-center transition-colors shadow-xs">
                                <LinkedinIcon />
                            </a>
                            <a href="https://twitter.com" target="_blank" rel="noreferrer" aria-label="X Twitter" className="w-8 h-8 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center justify-center transition-colors shadow-xs">
                                <TwitterIcon />
                            </a>
                            <a href="https://youtube.com" target="_blank" rel="noreferrer" aria-label="YouTube" className="w-8 h-8 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center justify-center transition-colors shadow-xs">
                                <YoutubeIcon />
                            </a>
                        </div>
                    </div>
                    <div className="text-left">
                        <h4 className="text-xs font-bold text-[#022456] dark:text-white mb-3 font-sans">Product</h4>
                        <ul className="space-y-2 text-[12px]">
                            <li><a href="/#features" className="hover:text-[#1D68FE] dark:hover:text-blue-400 transition-colors">Features</a></li>
                            <li><a href="/#industries" className="hover:text-[#1D68FE] dark:hover:text-blue-400 transition-colors">Industries</a></li>
                            <li><Link to="/pricing" className="hover:text-[#1D68FE] dark:hover:text-blue-400 transition-colors">Pricing</Link></li>
                            <li><a href="/#how-it-works" className="hover:text-[#1D68FE] dark:hover:text-blue-400 transition-colors">How it Works</a></li>
                        </ul>
                    </div>
                    <div className="text-left">
                        <h4 className="text-xs font-bold text-[#022456] dark:text-white mb-3 font-sans">Company</h4>
                        <ul className="space-y-2 text-[12px]">
                            <li><Link to="/contact" className="hover:text-[#1D68FE] dark:hover:text-blue-400 transition-colors">About Us</Link></li>
                            <li><a href="/#careers" onClick={(e) => e.preventDefault()} className="hover:text-[#1D68FE] dark:hover:text-blue-400 transition-colors cursor-pointer">Careers</a></li>
                            <li><Link to="/contact" className="hover:text-[#1D68FE] dark:hover:text-blue-400 transition-colors">Contact</Link></li>
                        </ul>
                    </div>
                    <div className="text-left">
                        <h4 className="text-xs font-bold text-[#022456] dark:text-white mb-3 font-sans">Support</h4>
                        <ul className="space-y-2 text-[12px]">
                            <li><Link to="/contact" className="hover:text-[#1D68FE] dark:hover:text-blue-400 transition-colors">Help Center</Link></li>
                            <li><Link to="/privacy" className="hover:text-[#1D68FE] dark:hover:text-blue-400 transition-colors">Privacy Policy</Link></li>
                            <li><Link to="/terms" className="hover:text-[#1D68FE] dark:hover:text-blue-400 transition-colors">Terms & Conditions</Link></li>
                        </ul>
                    </div>
                    <div className="sm:col-span-2 md:col-span-4 lg:col-span-1 text-left">
                        <h4 className="text-xs font-bold text-[#022456] dark:text-white mb-1.5 font-sans">
                            Subscribe to our newsletter
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3 leading-relaxed">
                            Get the latest updates and features.
                        </p>
                        <div className="flex items-center gap-2">
                            <input type="email" placeholder="Enter your email" readOnly className="w-full max-w-[240px] px-3.5 py-2 text-[12px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none" />
                            <button type="button" aria-label="Subscribe to newsletter" className="w-9 h-9 rounded-xl bg-[#1D68FE] text-white flex items-center justify-center hover:bg-blue-700 transition-colors shadow-xs shrink-0 cursor-pointer" >
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                </div>
                <div className="pt-5 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 gap-2">
                    <p>© 2026 OpsPilot. All rights reserved.</p>
                    <div className="flex items-center gap-4">
                        <Link to="/privacy" className="hover:text-slate-600 dark:hover:text-slate-300 transition-colors">Privacy Policy</Link>
                        <span>|</span>
                        <Link to="/terms" className="hover:text-slate-600 dark:hover:text-slate-300 transition-colors">Terms & Conditions</Link>
                    </div>
                </div>
            </div>
        </footer>
    );
};

export default Footer;