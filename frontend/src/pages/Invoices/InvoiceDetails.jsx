import React, { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, CreditCard, Banknote, CheckCircle2, Clock, Printer, User, Wrench, Receipt, Lock, AlertCircle } from "lucide-react";
import { invoiceService } from "../../services/invoiceService";
import { paymentService } from "../../services/paymentService";
import { Button } from "../../components/ui/Button";
import { Loader } from "../../components/ui";
import { PaymentReceiptModal } from "../../components/invoices/PaymentReceiptModal";
import { CollectPaymentDrawer } from "../../components/invoices/CollectPaymentDrawer";

export const InvoiceDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [invoice, setInvoice] = useState(null);
    const [loading, setLoading] = useState(true);
    const [paymentDrawerOpen, setPaymentDrawerOpen] = useState(false);
    const [receiptModalOpen, setReceiptModalOpen] = useState(false);
    const [activeReceipt, setActiveReceipt] = useState(null);

    const fetchInvoice = async () => {
        try {
            setLoading(true);
            const res = await invoiceService.getInvoiceById(id);
            setInvoice(res.data);
        } catch (err) {
            console.error("Failed to load invoice:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchInvoice();
    }, [id]);

    const handleFinalize = async () => {
        try {
            await invoiceService.finalizeInvoice(id);
            await fetchInvoice();
        } catch (err) {
            alert(err.message || "Failed to finalize invoice");
        }
    };

    const handlePaymentSuccess = async (result) => {
        setPaymentDrawerOpen(false);
        await fetchInvoice();

        const pId = result?.payment?.id || result?.paymentId;
        if (pId) {
            try {
                const rRes = await paymentService.getReceipt(pId);
                setActiveReceipt(rRes.data);
                setReceiptModalOpen(true);
            } catch (err) {
                console.error("Failed to load receipt:", err);
            }
        }
    };

    const handleViewReceipt = async (paymentId) => {
        try {
            const rRes = await paymentService.getReceipt(paymentId);
            setActiveReceipt(rRes.data);
            setReceiptModalOpen(true);
        } catch  {
            alert("Failed to load payment receipt");
        }
    };

    if (loading) {
        return (
            <div className="min-h-[60vh] flex items-center justify-center"><Loader size="lg" /></div>
        );
    }

    if (!invoice) {
        return (
            <div className="p-5 text-center space-y-4">
                <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Invoice Not Found</h2>
                <Button variant="outline" onClick={() => navigate("/invoices")}>Back to Invoices</Button>
            </div>
        );
    }

    const isDraft = invoice.status === "DRAFT";
    const isPaid = invoice.status === "PAID";
    const balance = parseFloat(invoice.balance_due || 0);

    return (
        <div className="p-4 sm:p-4 lg:p-5 space-y-4 max-w-5xl mx-auto">
            <div className="flex items-center justify-between">
                <button onClick={() => navigate("/invoices")} className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors">
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Invoices</span>
                </button>
                <div className="flex items-center gap-2">
                    {isDraft && (
                        <Button onClick={handleFinalize} className="text-xs bg-amber-600 hover:bg-amber-500 text-white flex items-center gap-1.5 font-semibold">
                            <Lock className="w-3.5 h-3.5" />
                            <span>Finalize & Issue Invoice</span>
                        </Button>
                    )}
                    {balance > 0 && !isDraft && invoice.status !== "VOID" && (
                        <Button onClick={() => setPaymentDrawerOpen(true)} className="text-xs bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1.5 font-semibold shadow-md shadow-blue-500/20">
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>Collect Payment</span>
                        </Button>
                    )}
                    {invoice.payments?.length > 0 && (
                        <Button variant="outline" onClick={() => handleViewReceipt(invoice.payments[0].id)} className="text-xs border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                            <Receipt className="w-3.5 h-3.5" />
                            <span>View Latest Receipt</span>
                        </Button>
                    )}
                </div>
            </div>
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 backdrop-blur-sm p-4 sm:p-5 space-y-4 shadow-xl">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
                    <div>
                        <div className="flex items-center gap-2.5">
                            <h1 className="text-2xl font-black text-slate-900 dark:text-white font-mono tracking-tight">{invoice.invoice_number}</h1>
                            {isPaid ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
                                    <CheckCircle2 className="w-3 h-3" />
                                    PAID IN FULL
                                </span>
                            ) : isDraft ? (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700">DRAFT</span>
                            ) : (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70">
                                    <Clock className="w-3 h-3" />
                                    PAYMENT DUE
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Issued by {invoice.organization_name || "OpsPilot Workspace"}</p>
                    </div>
                    <div className="text-left sm:text-right text-xs space-y-1">
                        <div className="text-slate-500 dark:text-slate-400">Date:{" "}
                            <span className="font-semibold text-slate-800 dark:text-slate-100">{new Date(invoice.created_at).toLocaleDateString("en-IN")}</span>
                        </div>
                        {invoice.due_date && (
                            <div className="text-slate-500 dark:text-slate-400">Due Date:{" "}
                                <span className="font-semibold text-slate-800 dark:text-slate-100">{new Date(invoice.due_date).toLocaleDateString("en-IN")}</span>
                            </div>
                        )}
                        {invoice.job_number && (
                            <div className="text-slate-500 dark:text-slate-400">Job Ref:{" "}
                                <Link to={`/jobs/${invoice.job_id}`} className="font-mono text-blue-700 dark:text-blue-300 hover:underline">#{invoice.job_number}</Link>
                            </div>
                        )}
                    </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                    <div className="space-y-1">
                        <span className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
                            <User className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" /> Billed To
                        </span>
                        <div className="text-sm font-bold text-slate-900 dark:text-white">{invoice.customer_name}</div>
                        <div className="text-slate-500 dark:text-slate-400">{invoice.customer_phone}</div>
                        {invoice.customer_email && (
                            <div className="text-slate-500 dark:text-slate-400">{invoice.customer_email}</div>
                        )}
                        {invoice.customer_address && (
                            <div className="text-slate-500 dark:text-slate-400 mt-1">{invoice.customer_address}</div>
                        )}
                    </div>
                    <div className="space-y-1">
                        <span className="text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5">
                            <Wrench className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-300" /> Service
                            Information
                        </span>
                        <div className="text-sm font-bold text-slate-900 dark:text-white">{invoice.service_name || "Field Service"}</div>
                        <div className="text-slate-500 dark:text-slate-400">Job Status: {invoice.job_status || "COMPLETED"}</div>
                        {invoice.notes && (
                            <div className="text-slate-500 dark:text-slate-400 italic mt-1">{invoice.notes}</div>
                        )}
                    </div>
                </div>
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    <table className="w-full text-xs text-left">
                        <thead className="bg-white/80 dark:bg-slate-900/80 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 font-semibold">
                            <tr>
                                <th className="py-3 px-4">Item & Description</th>
                                <th className="py-3 px-4 text-center">Type</th>
                                <th className="py-3 px-4 text-center">Quantity</th>
                                <th className="py-3 px-4 text-right">Unit Price</th>
                                <th className="py-3 px-4 text-right">Total Price</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                            {invoice.items?.map((item) => (
                                <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                                    <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-100">{item.description}</td>
                                    <td className="py-3 px-4 text-center">
                                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 uppercase">{item.item_type}</span>
                                    </td>
                                    <td className="py-3 px-4 text-center text-slate-700 dark:text-slate-200 font-mono">{item.quantity}</td>
                                    <td className="py-3 px-4 text-right text-slate-700 dark:text-slate-200 font-mono">₹{parseFloat(item.unit_price).toFixed(2)}</td>
                                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-white">₹{parseFloat(item.total_price).toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <div className="flex justify-end">
                    <div className="w-full sm:w-80 space-y-2 text-xs">
                        <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-800">
                            <span className="text-slate-500 dark:text-slate-400">Subtotal:</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-100 font-mono">₹{parseFloat(invoice.subtotal).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-800">
                            <span className="text-slate-500 dark:text-slate-400">GST Tax ({parseFloat(invoice.tax_rate)}%):</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-100 font-mono">₹{parseFloat(invoice.tax_amount).toFixed(2)}</span>
                        </div>
                        {parseFloat(invoice.discount_amount) > 0 && (
                            <div className="flex justify-between py-1 border-b border-slate-200 dark:border-slate-800 text-emerald-700 dark:text-emerald-300">
                                <span>Discount:</span>
                                <span className="font-mono">-₹{parseFloat(invoice.discount_amount).toFixed(2)}</span>
                            </div>
                        )}
                        <div className="flex justify-between py-1.5 border-b border-slate-200 dark:border-slate-800 text-sm font-bold">
                            <span className="text-slate-900 dark:text-white">Total Amount:</span>
                            <span className="text-slate-900 dark:text-white font-mono">₹{parseFloat(invoice.total_amount).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between py-2 text-base font-extrabold">
                            <span className="text-slate-700 dark:text-slate-200">Balance Due:</span>
                            <span className={`font-mono ${balance > 0 ? "text-amber-800" : "text-emerald-700"}`}>₹{balance.toFixed(2)}</span>
                        </div>
                    </div>
                </div>
                {invoice.payments && invoice.payments.length > 0 && (
                    <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-3">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
                            <Receipt className="w-4 h-4 text-blue-700 dark:text-blue-300" />
                            <span>Payment History & Digital Receipts</span>
                        </h3>
                        <div className="space-y-2">
                            {invoice.payments.map((p) => (
                                <div key={p.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                                    <div className="flex items-center gap-3">
                                        <div
                                            className={`w-8 h-8 rounded-lg flex items-center justify-center ${p.payment_method === "RAZORPAY"
                                                    ? "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                                                    : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                                }`}
                                        >
                                            {p.payment_method === "RAZORPAY" ? (
                                                <CreditCard className="w-4 h-4" />
                                            ) : (
                                                <Banknote className="w-4 h-4" />
                                            )}
                                        </div>
                                        <div>
                                            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                                <span>₹{parseFloat(p.amount).toFixed(2)}</span>
                                                <span className="text-[10px] font-semibold px-2 py-0.2 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">{p.status}</span>
                                            </div>
                                            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">{p.payment_method} • Ref: {p.gateway_payment_id}</div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                            {new Date(
                                                p.captured_at || p.created_at,
                                            ).toLocaleDateString("en-IN", {
                                                day: "numeric",
                                                month: "short",
                                                hour: "2-digit",
                                                minute: "2-digit",
                                            })}
                                        </div>
                                        {p.status === "CAPTURED" && (
                                            <Button size="sm" variant="outline" onClick={() => handleViewReceipt(p.id)} className="text-[11px] h-7 px-2.5 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                                                <Printer className="w-3 h-3" />
                                                <span>Receipt</span>
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
            <CollectPaymentDrawer invoice={invoice} isOpen={paymentDrawerOpen} onClose={() => setPaymentDrawerOpen(false)} onPaymentSuccess={handlePaymentSuccess}/>
            <PaymentReceiptModal receipt={activeReceipt} isOpen={receiptModalOpen} onClose={() => setReceiptModalOpen(false)}/>
        </div>
    );
};

export default InvoiceDetails;