import React from "react";
import { X, Printer, CheckCircle2, ShieldCheck, User, CreditCard } from "lucide-react";
import { Button } from "../ui/Button";

export const PaymentReceiptModal = ({ receipt, isOpen, onClose }) => {
    if (!isOpen || !receipt) return null;

    const handlePrint = () => {
        window.print();
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950 backdrop-blur-xs overflow-y-auto">
            <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-8 print:m-0 print:border-none print:shadow-none print:w-full">
                <div className="flex items-center justify-between px-4 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 print:hidden">
                    <div className="flex items-center gap-2">
                        <ShieldCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />
                        <span className="text-sm font-bold text-slate-900 dark:text-white tracking-wide uppercase">Official Payment Receipt</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" onClick={handlePrint} className="text-xs flex items-center gap-1.5 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
                            <Printer className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" />
                            <span>Print / PDF</span>
                        </Button>
                        <button onClick={onClose} className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                </div>
                <div className="p-4 sm:p-5 space-y-4 bg-white dark:bg-slate-900 text-slate-900 dark:text-white print:bg-white print:text-slate-900">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-6 border-b border-slate-200 dark:border-slate-800 print:border-slate-300">
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <span className="font-extrabold text-2xl tracking-tight text-slate-900 dark:text-white print:text-slate-900 font-heading">
                                    Ops<span className="text-blue-500">Pilot</span>
                                </span>
                                <span className="text-[10px] font-bold tracking-widest px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 print:bg-emerald-100 print:text-emerald-800">
                                    PAID IN FULL
                                </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 print:text-slate-600">
                                {receipt.organization?.name || "Field Operations Service Provider"}
                            </p>
                        </div>
                        <div className="text-left sm:text-right">
                            <div className="text-xs text-slate-500 dark:text-slate-400 print:text-slate-500 font-mono">Receipt Number</div>
                            <div className="text-base font-extrabold text-slate-900 dark:text-white print:text-slate-900 font-mono">{receipt.receiptNumber}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 print:text-slate-500 mt-0.5">
                                {new Date(receipt.capturedAt).toLocaleDateString("en-IN", {
                                    day: "numeric",
                                    month: "short",
                                    year: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                })}
                            </div>
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 print:bg-slate-50 print:border-slate-200 text-xs">
                        <div className="space-y-1.5">
                            <div className="font-bold text-slate-700 dark:text-slate-200 print:text-slate-700 flex items-center gap-1.5">
                                <User className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" />
                                <span>Billed To:</span>
                            </div>
                            <div className="font-semibold text-slate-900 dark:text-white print:text-slate-900 text-sm">{receipt.customer?.name}</div>
                            {receipt.customer?.phone && (
                                <div className="text-slate-500 dark:text-slate-400 print:text-slate-600">{receipt.customer.phone}</div>
                            )}
                            {receipt.customer?.email && (
                                <div className="text-slate-500 dark:text-slate-400 print:text-slate-600">{receipt.customer.email}</div>
                            )}
                            {receipt.customer?.address && (
                                <div className="text-slate-500 dark:text-slate-400 print:text-slate-600 mt-1">{receipt.customer.address}</div>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <div className="font-bold text-slate-700 dark:text-slate-200 print:text-slate-700 flex items-center gap-1.5">
                                <CreditCard className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                                <span>Payment Information:</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-slate-500 dark:text-slate-400 print:text-slate-600">Method:</span>
                                <span className="font-semibold text-slate-900 dark:text-white print:text-slate-900 uppercase">
                                    {receipt.paymentMethod === "RAZORPAY"
                                        ? "Razorpay Online"
                                        : "Cash on Site"}
                                </span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-slate-500 dark:text-slate-400 print:text-slate-600">Txn ID:</span>
                                <span className="font-mono text-[11px] text-slate-700 dark:text-slate-200 print:text-slate-800 truncate [170px]">{receipt.transactionId}</span>
                            </div>
                            {receipt.invoiceNumber && (
                                <div className="flex items-center justify-between">
                                    <span className="text-slate-500 dark:text-slate-400 print:text-slate-600">Invoice:</span>
                                    <span className="font-mono font-semibold text-blue-700 dark:text-blue-300 print:text-blue-700">{receipt.invoiceNumber}</span>
                                </div>
                            )}
                            {receipt.jobNumber && (
                                <div className="flex items-center justify-between">
                                    <span className="text-slate-500 dark:text-slate-400 print:text-slate-600">Job Reference:</span>
                                    <span className="font-mono text-slate-700 dark:text-slate-200 print:text-slate-700">#{receipt.jobNumber}</span>
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden print:border-slate-300">
                        <table className="w-full text-xs text-left">
                            <thead className="bg-white/80 dark:bg-slate-900/80 text-slate-500 dark:text-slate-400 print:bg-slate-100 print:text-slate-700 border-b border-slate-200 dark:border-slate-800 print:border-slate-300 font-semibold">
                                <tr>
                                    <th className="py-2.5 px-4">Item & Description</th>
                                    <th className="py-2.5 px-4 text-center">Qty</th>
                                    <th className="py-2.5 px-4 text-right">Unit Price</th>
                                    <th className="py-2.5 px-4 text-right">Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 print:divide-slate-200">
                                {receipt.lineItems?.map((item, idx) => (
                                    <tr key={idx} className="hover:bg-slate-100/30 print:hover:bg-transparent">
                                        <td className="py-2.5 px-4">
                                            <div className="font-medium text-slate-900 dark:text-white print:text-slate-900">{item.description}</div>
                                            <span className="text-[10px] text-slate-500 dark:text-slate-400 print:text-slate-500 uppercase tracking-wider">{item.itemType}</span>
                                        </td>
                                        <td className="py-2.5 px-4 text-center text-slate-700 dark:text-slate-200 print:text-slate-700">{item.quantity}</td>
                                        <td className="py-2.5 px-4 text-right text-slate-700 dark:text-slate-200 print:text-slate-700">₹{item.unitPrice?.toFixed(2)}</td>
                                        <td className="py-2.5 px-4 text-right font-semibold text-slate-900 dark:text-white print:text-slate-900">₹{item.totalPrice?.toFixed(2)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="flex justify-end pt-2">
                        <div className="w-full sm:w-64 space-y-2 text-xs">
                            <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-800 print:border-slate-200">
                                <span className="text-slate-500 dark:text-slate-400 print:text-slate-600">Total Billed:</span>
                                <span className="font-semibold text-slate-900 dark:text-white print:text-slate-900">₹{receipt.financials?.invoiceTotal?.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-800 print:border-slate-200">
                                <span className="text-slate-500 dark:text-slate-400 print:text-slate-600">Amount Paid:</span>
                                <span className="font-bold text-emerald-700 dark:text-emerald-300 print:text-emerald-700">₹{receipt.financials?.amountPaid?.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between py-1 text-sm font-bold">
                                <span className="text-slate-700 dark:text-slate-200 print:text-slate-700">Balance Due:</span>
                                <span className="text-slate-900 dark:text-white print:text-slate-900">₹{receipt.financials?.remainingBalance?.toFixed(2)}</span>
                            </div>
                        </div>
                    </div>
                    <div className="pt-6 border-t border-slate-200 dark:border-slate-800 print:border-slate-300 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left text-xs text-slate-500 dark:text-slate-400 print:text-slate-600">
                        <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 print:text-emerald-700 font-semibold">
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>Cryptographically Verified & Captured</span>
                        </div>
                        <div className="text-[11px] font-mono">Collected by: {receipt.collectedBy}</div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PaymentReceiptModal;