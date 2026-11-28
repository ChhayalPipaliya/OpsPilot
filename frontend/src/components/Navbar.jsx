import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Compass, Menu, X, ArrowRight, User, LogOut, Activity, ChevronDown} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { ThemeToggle } from "./ui/ThemeToggle";

export const Navbar = () => {
    const [isScrolled, setIsScrolled] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();
    const { user, organization, isAuthenticated, logout } = useAuth();

    useEffect(() => {
        const handleScroll = () => {
            setIsScrolled(window.scrollY > 20);
        };
        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    useEffect(() => {
        setMobileMenuOpen(false);
    }, [location.pathname]);

    const navLinks = [
        { name: "Home", href: "/#hero" },
        { name: "Features", href: "/#features" },
        { name: "Industries", href: "/#industries" },
        { name: "How It Works", href: "/#how-it-works" },
        { name: "Pricing", href: "/pricing", isRoute: true },
        { name: "Contact", href: "/contact", isRoute: true },
    ];

    const handleNavClick = (e, href) => {
        if (href.startsWith("/#")) {
            const targetId = href.replace("/#", "");
            if (location.pathname === "/") {
                e.preventDefault();
                const element = document.getElementById(targetId);
                if (element) {
                    element.scrollIntoView({ behavior: "smooth" });
                }
            }
        }
    };

    const homeLink = "/";
    return (
        <header
            className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 flex flex-col ${isScrolled
                ? "bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shadow-sm shadow-slate-200/60 dark:shadow-none" : "bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm border-b border-slate-200/60 dark:border-slate-800/60"
            }`}
        >
            <div className={`transition-all duration-300 ${isScrolled ? "py-3" : "py-4"}`}>
                <div className="max-w-[1260px] mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between">
                        <Link to={homeLink} className="flex items-center gap-2.5 group">
                            <div className="w-9 h-9 rounded-xl bg-[#1D68FE] flex items-center justify-center shadow-md shadow-blue-500/25 group-hover:scale-105 transition-transform duration-200">
                                <Compass className="w-5 h-5 text-white transform -rotate-45 group-hover:rotate-0 transition-transform duration-300" />
                            </div>
                            <span className="font-extrabold text-xl tracking-tight text-slate-900 dark:text-white font-heading leading-none">
                                OpsPilot
                            </span>
                        </Link>
                        <nav className="hidden md:flex items-center gap-1 lg:gap-1.5">
                            {isAuthenticated ? (
                                <>
                                    <Link to="/dashboard"
                                        className={`px-3.5 py-1.5 text-[13px] font-medium rounded-lg transition-colors ${location.pathname === "/dashboard" ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"}`}
                                    >
                                        Dashboard
                                    </Link>
                                    <Link to="/customers"
                                        className={`px-3.5 py-1.5 text-[13px] font-medium rounded-lg transition-colors ${location.pathname.startsWith("/customers") ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"}`}
                                    >
                                        Customers
                                    </Link>
                                    <Link to="/service-requests"
                                        className={`px-3.5 py-1.5 text-[13px] font-medium rounded-lg transition-colors ${location.pathname.startsWith("/service-requests") ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"}`}
                                    >
                                        Requests
                                    </Link>
                                    <Link to="/jobs"
                                        className={`px-3.5 py-1.5 text-[13px] font-medium rounded-lg transition-colors ${location.pathname.startsWith("/jobs") ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"}`}
                                    >
                                        Jobs
                                    </Link>
                                </>
                            ) : (
                                navLinks.map((link) => {
                                    const isHomeActive = link.name === "Home" && (location.pathname === "/" || location.pathname === "");
                                    const baseClass = isHomeActive
                                        ? "px-3.5 py-1 text-[13px] font-semibold text-[#1D68FE] border-b-2 border-[#1D68FE] transition-colors"
                                        : "px-3.5 py-1.5 text-[13px] font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors";
                                    return link.isRoute ? (
                                        <Link key={link.name} to={link.href} className={baseClass}>
                                            {link.name}
                                        </Link>
                                    ) : (
                                        <a key={link.name} href={link.href} onClick={(e) => handleNavClick(e, link.href)} className={baseClass}>
                                            {link.name}
                                        </a>
                                    );
                                })
                            )}
                        </nav>
                        <div className="hidden sm:flex items-center gap-2.5">
                            <ThemeToggle size="sm" />
                            {isAuthenticated ? (
                                <div className="flex items-center gap-3">
                                    <button onClick={() => navigate("/dashboard")} className="flex items-center gap-2 px-4 py-2 bg-[#1D68FE] text-white text-sm font-semibold rounded-xl hover:bg-blue-700 transition-colors shadow-sm shadow-blue-600/25">
                                        <Activity className="w-4 h-4" />
                                        Dashboard
                                    </button>
                                    <div className="flex flex-col text-right">
                                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                            {user?.fullName || user?.name || user?.email}
                                        </span>
                                        <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">
                                            {organization?.name || "Workspace Active"}
                                        </span>
                                    </div>
                                    <button onClick={logout} className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors border border-slate-200 dark:border-slate-700">
                                        <LogOut className="w-4 h-4" />
                                        Sign Out
                                    </button>
                                </div>
                            ) : (
                                <>
                                    <button onClick={() => navigate("/login")} className="px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                                        Login
                                    </button>
                                    <button onClick={() => navigate("/register")} className="flex items-center gap-1.5 px-5 py-2 bg-[#1D68FE] text-white text-sm font-semibold rounded-full hover:bg-blue-700 transition-all shadow-sm shadow-blue-600/25 hover:-translate-y-0.5">
                                        Get Started
                                        <ArrowRight className="w-4 h-4" />
                                    </button>
                                </>
                            )}
                        </div>
                        <div className="flex sm:hidden items-center gap-2">
                            <ThemeToggle size="sm" />
                            {isAuthenticated ? (
                                <button onClick={logout} className="px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                                    Sign Out
                                </button>
                            ) : (
                                <button onClick={() => navigate("/login")} className="px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white">
                                    Login
                                </button>
                            )}
                            <button type="button" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label="Toggle navigation menu" className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 focus:outline-none">
                                {mobileMenuOpen ? (
                                    <X className="w-5 h-5" />
                                ) : (
                                    <Menu className="w-5 h-5" />
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            {mobileMenuOpen && (
                <div className="sm:hidden fixed inset-x-0 top-[65px] bg-white/98 dark:bg-slate-900/98 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800 p-4 shadow-xl animate-in slide-in-from-top-2 duration-200">
                    <nav className="flex flex-col gap-2">
                        {isAuthenticated ? (
                            <>
                                <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)} className="px-4 py-2.5 text-base font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl">
                                    Dashboard
                                </Link>
                                <Link to="/customers" onClick={() => setMobileMenuOpen(false)} className="px-4 py-2.5 text-base font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl">
                                    Customers
                                </Link>
                                <Link to="/service-requests" onClick={() => setMobileMenuOpen(false)} className="px-4 py-2.5 text-base font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl">
                                    Service Requests
                                </Link>
                                <Link to="/jobs" onClick={() => setMobileMenuOpen(false)} className="px-4 py-2.5 text-base font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl">
                                    Field Jobs
                                </Link>
                                <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                                    <button className="w-full px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                        onClick={() => {
                                            setMobileMenuOpen(false);
                                            logout();
                                        }}
                                    >
                                        Sign Out
                                    </button>
                                </div>
                            </>
                        ) : (
                            <>
                                {navLinks.map((link) =>
                                    link.isRoute ? (
                                        <Link key={link.name} to={link.href} onClick={() => setMobileMenuOpen(false)} className="px-4 py-2.5 text-base font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors">
                                            {link.name}
                                        </Link>
                                    ) : (
                                        <a key={link.name} href={link.href}  className="px-4 py-2.5 text-base font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                                            onClick={(e) => {
                                                handleNavClick(e, link.href);
                                                setMobileMenuOpen(false);
                                            }}
                                        >
                                            {link.name}
                                        </a>
                                    ),
                                )}
                                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-3">
                                    <button className="w-full px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                        onClick={() => {
                                            setMobileMenuOpen(false);
                                            navigate("/login");
                                        }}
                                    >
                                        Login to Workspace
                                    </button>
                                    <button className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 transition-colors"
                                        onClick={() => {
                                            setMobileMenuOpen(false);
                                            navigate("/register");
                                        }}
                                    >
                                        Start Free Trial <ArrowRight className="w-4 h-4" />
                                    </button>
                                </div>
                            </>
                        )}
                    </nav>
                </div>
            )}
        </header>
    );
};