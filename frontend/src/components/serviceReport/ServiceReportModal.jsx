import React, { useRef, useState } from "react";
import { Printer, CheckCircle2, MapPin, ShieldCheck, Wrench, Camera, UserCheck, Sliders, Activity, Download, Loader2, Sparkles, ArrowRight } from "lucide-react";
import { Modal } from "../ui";
import technicianService from "../../services/technicianService";
import { toast } from "../../utils/toast";

export const ServiceReportModal = ({ isOpen, onClose, report }) => {
    const printRef = useRef(null);
    const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
    const [isPrinting, setIsPrinting] = useState(false);

    if (!report) return null;

    const { reportNumber, reportId, job, customer, asset, technician, bookingSpecifications = [], technicalMeasurements = [], onSiteMeasurements = [], postServiceReadings = [], comparisons = [], locationEvents = [], execution, media = { before: [], after: [] }, partsUsed = [], partsTotal = 0, approval } = report;
    const onSiteList = onSiteMeasurements && onSiteMeasurements.length > 0 ? onSiteMeasurements
        : (technicalMeasurements || []).filter(
            (f) => !(postServiceReadings || []).some((pf) => pf.key === f.key),
        );

    const displayReportNumber = reportNumber || reportId || (job?.jobNumber ? `RPT-${job.jobNumber}` : "RPT");
    const handlePrint = async () => {
        if (!job?.id || isPrinting) return;

        try {
            setIsPrinting(true);
            const htmlContent = await technicianService.getServiceReportHtml(job.id);

            let printFrame = document.getElementById( "opspilot-service-report-print-frame" );
            if (!printFrame) {
                printFrame = document.createElement("iframe");
                printFrame.id = "opspilot-service-report-print-frame";
                printFrame.style.position = "fixed";
                printFrame.style.top = "-9999px";
                printFrame.style.left = "-9999px";
                printFrame.style.width = "0px";
                printFrame.style.height = "0px";
                printFrame.style.border = "none";
                document.body.appendChild(printFrame);
            }

            const frameDoc = printFrame.contentWindow || printFrame.contentDocument;
            const doc = frameDoc.document || frameDoc;
            doc.open();
            doc.write(htmlContent);
            doc.close();

            setTimeout(() => {
                if (printFrame.contentWindow) {
                    printFrame.contentWindow.focus();
                    printFrame.contentWindow.print();
                }
                setIsPrinting(false);
            }, 300);
        } catch  {
            toast.error("Failed to load printable service report.");
            setIsPrinting(false);
        }
    };

    const handleDownloadPdf = async () => {
        if (!job?.id || isDownloadingPdf) return;

        try {
            setIsDownloadingPdf(true);
            const safeNumber = displayReportNumber.replace(/[^a-zA-Z0-9-_]/g, "_");
            const filename = `Service-Report-${safeNumber}.pdf`;
            await technicianService.downloadServiceReportPdf(job.id, filename);
            toast.success("Service Report PDF downloaded successfully.");
        } catch (error) {
            toast.error(
                error.response?.data?.message || "Failed to download Service Report PDF.",
            );
        } finally {
            setIsDownloadingPdf(false);
        }
    };

    const arrivalEvent = locationEvents.find((e) => e.eventType === "ARRIVED");
    return (
        <Modal isOpen={isOpen} onClose={onClose} maxWidth="3xl" title={`Service Proof Report #${displayReportNumber}`}>
            <div className="space-y-4 max-h-[80vh] overflow-y-auto pr-1 text-slate-900 dark:text-white" ref={printRef}>
                <div className="bg-gradient-to-r from-blue-950/80 via-indigo-950/70 to-slate-900 border border-blue-200 dark:border-blue-800/70 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-bold font-mono tracking-widest text-blue-700 dark:text-blue-300 uppercase">Digital Service Proof</span>
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
                                <CheckCircle2 className="w-3 h-3" />Audited & Verified
                            </span>
                        </div>
                        <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white mt-1">{job?.title || "Field Service Report"}</h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Work Order:{" "}
                            <span className="font-mono text-slate-700 dark:text-slate-200 font-semibold">{job?.jobNumber}</span>{" "}
                            • Completed:{" "}
                            {job?.completedAt ? new Date(job.completedAt).toLocaleString() : "N/A"}
                        </p>
                    </div>
                    <div className="flex items-center gap-2 self-start sm:self-auto">
                        {job?.id && (
                            <button type="button" onClick={handleDownloadPdf} disabled={isDownloadingPdf} title="Download authentic PDF report"
                                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs font-semibold text-white transition-colors shadow-sm cursor-pointer disabled:cursor-not-allowed"
                            >
                                {isDownloadingPdf ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Download className="w-4 h-4" />
                                )}
                                <span>{isDownloadingPdf ? "Generating PDF..." : "Download PDF"}</span>
                            </button>
                        )}
                        <button type="button" onClick={handlePrint} disabled={isPrinting} title="Print clean service report"
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white transition-colors cursor-pointer disabled:cursor-not-allowed"
                        >
                            {isPrinting ? (
                                <Loader2 className="w-4 h-4 animate-spin text-blue-700 dark:text-blue-300" />
                            ) : (
                                <Printer className="w-4 h-4 text-blue-700 dark:text-blue-300" />
                            )}
                            <span>{isPrinting ? "Preparing..." : "Print"}</span>
                        </button>
                    </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-1.5">
                        <span className="font-bold text-slate-500 dark:text-slate-400 uppercase font-mono text-[10px] block">Customer Details</span>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">{customer?.name || "N/A"}</p>
                        {customer?.companyName && (
                            <p className="text-slate-500 dark:text-slate-400">{customer.companyName}</p>
                        )}
                        {customer?.phone && (
                            <p className="text-slate-700 dark:text-slate-200 font-mono text-[11px]">{customer.phone}</p>
                        )}
                        {customer?.address && (
                            <p className="text-slate-500 dark:text-slate-400 line-clamp-2">{customer.address}</p>
                        )}
                    </div>
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-1.5">
                        <span className="font-bold text-slate-500 dark:text-slate-400 uppercase font-mono text-[10px] block">Asset Passport</span>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">{asset?.name || "None Specified"}</p>
                        {asset?.serialNumber && (
                            <p className="text-slate-700 dark:text-slate-200 font-mono text-[11px]">S/N: {asset.serialNumber}</p>
                        )}
                        {asset?.modelNumber && (
                            <p className="text-slate-500 dark:text-slate-400 text-[11px]">Model: {asset.modelNumber}</p>
                        )}
                        {asset?.category && (
                            <p className="text-blue-700 dark:text-blue-300 text-[11px]">{asset.category}</p>
                        )}
                    </div>
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-1.5">
                        <span className="font-bold text-slate-500 dark:text-slate-400 uppercase font-mono text-[10px] block">Field Technician</span>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">{technician?.name || "Assigned Tech"}</p>
                        {technician?.phone && (
                            <p className="text-slate-700 dark:text-slate-200 font-mono text-[11px]">{technician.phone}</p>
                        )}
                        {technician?.vehicleInfo && (
                            <p className="text-slate-500 dark:text-slate-400 text-[11px]">Vehicle: {technician.vehicleInfo}</p>
                        )}
                    </div>
                </div>
                {arrivalEvent && (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2.5">
                            <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70">
                                <MapPin className="w-4 h-4" />
                            </div>
                            <div>
                                <span className="font-semibold text-slate-900 dark:text-white block">GPS On-Site Arrival Verified</span>
                                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                    Coordinates: {arrivalEvent.latitude}, {arrivalEvent.longitude}
                                    {arrivalEvent.accuracyMeters && ` (±${Math.round(arrivalEvent.accuracyMeters)}m)`}
                                </span>
                            </div>
                        </div>
                        <span className="text-slate-500 dark:text-slate-400 text-[11px] font-mono whitespace-nowrap">{new Date(arrivalEvent.recordedAt).toLocaleTimeString()}</span>
                    </div>
                )}
                {bookingSpecifications.length > 0 && (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                            <div className="flex items-center gap-2">
                                <Sliders className="w-4 h-4 text-blue-700 dark:text-blue-300" />
                                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 font-mono">Booked Service & Equipment Specifications</h3>
                            </div>
                            <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 px-2 py-0.5 rounded font-mono">Captured at Booking</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                            {bookingSpecifications.map((field) => (
                                <div key={field.key} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mb-0.5">{field.label}</div>
                                    <div className={`font-semibold break-words ${field.hasValue ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400 italic"}`}>{field.formattedValue}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
                {onSiteList.length > 0 && (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                            <div className="flex items-center gap-2">
                                <Activity className="w-4 h-4 text-cyan-700" />
                                <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-700 font-mono">On-Site Technical Readings & Verification</h3>
                            </div>
                            <span className="text-[10px] bg-cyan-50 text-cyan-700 border border-cyan-200 px-2 py-0.5 rounded font-mono">Technician Verified</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                            {onSiteList.map((field) => (
                                <div key={field.key} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-cyan-900/30 text-xs">
                                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mb-0.5">{field.label}</div>
                                    <div className={`font-semibold break-words ${field.hasValue ? "text-cyan-700" : "text-slate-500 dark:text-slate-400 italic"}`}>{field.formattedValue}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
                {postServiceReadings.length > 0 && (
                    <div className="bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/70 rounded-xl p-4 space-y-3">
                        <div className="flex items-center justify-between pb-2 border-b border-emerald-900/40">
                            <div className="flex items-center gap-2">
                                <Sparkles className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 font-mono">Post-Service Readout & Final Technical Verification</h3>
                            </div>
                            <span className="text-[10px] bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 px-2 py-0.5 rounded font-mono">Final Verification Passed</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                            {postServiceReadings.map((field) => (
                                <div key={field.key} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-emerald-900/40 text-xs">
                                    <div className="text-[11px] text-emerald-700/80 font-medium mb-0.5">{field.label}</div>
                                    <div className={`font-semibold break-words ${field.hasValue ? "text-emerald-700 font-mono" : "text-slate-500 dark:text-slate-400 italic"}`}>{field.formattedValue}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
                {comparisons.length > 0 && (
                    <div className="bg-white dark:bg-slate-900 border border-sky-200 rounded-xl p-4 space-y-3">
                        <div className="flex items-center justify-between pb-2 border-b border-sky-900/40">
                            <div className="flex items-center gap-2">
                                <Activity className="w-4 h-4 text-sky-700" />
                                <h3 className="text-xs font-bold uppercase tracking-wider text-sky-700 font-mono">Pre vs Post Service Performance Comparison</h3>
                            </div>
                            <span className="text-[10px] bg-sky-50 text-sky-700 border border-sky-200 px-2 py-0.5 rounded font-mono">Differential
                            </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {comparisons.map((c, idx) => (
                                <div key={idx} className="p-3 rounded-lg bg-sky-50 border border-sky-200 text-xs space-y-1.5">
                                    <div className="font-bold text-sky-700 flex items-center justify-between">
                                        <span>{c.metric}</span>
                                        <span className="text-[10px] bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 px-1.5 py-0.5 rounded">{c.status}</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                                        <span className="text-slate-500 dark:text-slate-400">{c.initialLabel}:{" "}
                                            <strong className="text-slate-900 dark:text-white">{c.initialValue}</strong>
                                        </span>
                                        <ArrowRight className="w-3.5 h-3.5 text-sky-700" />
                                        <span className="text-slate-500 dark:text-slate-400">{c.finalLabel}:{" "}
                                            <strong className="text-emerald-700 dark:text-emerald-300">{c.finalValue}</strong>
                                        </span>
                                    </div>
                                    <div className="text-[11px] font-semibold text-sky-700 font-mono">{c.differential}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                    <div className="flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                        <Wrench className="w-4 h-4 text-blue-700 dark:text-blue-300" />
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 font-mono">On-Site Execution Summary</h3>
                    </div>
                    <div className="space-y-2 text-xs">
                        <div>
                            <span className="text-slate-500 dark:text-slate-400 font-semibold block mb-0.5">Diagnostic Assessment:</span>
                            <p className="text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 whitespace-pre-wrap">{execution?.diagnosisNotes || "No diagnosis notes recorded."}</p>
                        </div>
                        <div>
                            <span className="text-slate-500 dark:text-slate-400 font-semibold block mb-0.5">Work Carried Out:</span>
                            <p className="text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-slate-950 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 whitespace-pre-wrap">{execution?.workPerformed || "No work execution details recorded."}</p>
                        </div>
                    </div>
                </div>
                <div className="space-y-3">
                    <div className="flex items-center gap-2">
                        <Camera className="w-4 h-4 text-purple-700" />
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 font-mono">Service Evidence Photos</h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
                            <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300 block mb-2 font-mono">BEFORE SERVICE ({media.before?.length || 0})</span>
                            {media.before && media.before.length > 0 ? (
                                <div className="grid grid-cols-2 gap-2">
                                    {media.before.map((m) => (
                                        <div key={m.id} className="relative group rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 aspect-video bg-white dark:bg-slate-900">
                                            <img src={m.fileUrl} alt={m.caption || "Before"} className="w-full h-full object-cover"/>
                                            <div className="absolute inset-x-0 bottom-0 bg-white/80 dark:bg-slate-900/80 p-1 text-[9px] text-slate-700 dark:text-slate-200 truncate">{new Date(m.createdAt).toLocaleTimeString()}</div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs text-slate-500 dark:text-slate-400 italic">No before photos recorded.</p>
                            )}
                        </div>
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
                            <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 block mb-2 font-mono">AFTER SERVICE ({media.after?.length || 0})</span>
                            {media.after && media.after.length > 0 ? (
                                <div className="grid grid-cols-2 gap-2">
                                    {media.after.map((m) => (
                                        <div key={m.id} className="relative group rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 aspect-video bg-white dark:bg-slate-900">
                                            <img src={m.fileUrl} alt={m.caption || "After"} className="w-full h-full object-cover" />
                                            <div className="absolute inset-x-0 bottom-0 bg-white/80 dark:bg-slate-900/80 p-1 text-[9px] text-slate-700 dark:text-slate-200 truncate">{new Date(m.createdAt).toLocaleTimeString()}</div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs text-slate-500 dark:text-slate-400 italic">No after photos recorded.</p>
                            )}
                        </div>
                    </div>
                </div>
                {partsUsed.length > 0 && (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 font-mono">Parts & Consumables Utilized</h3>
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs text-left">
                                <thead>
                                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-mono">
                                        <th className="pb-1.5 font-medium">Part Name</th>
                                        <th className="pb-1.5 font-medium">Part #</th>
                                        <th className="pb-1.5 font-medium text-center">Qty</th>
                                        <th className="pb-1.5 font-medium text-right">Cost</th>
                                        <th className="pb-1.5 font-medium text-right">Total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                    {partsUsed.map((p) => (
                                        <tr key={p.id}>
                                            <td className="py-2 text-slate-900 dark:text-white font-medium">{p.partName}</td>
                                            <td className="py-2 text-slate-500 dark:text-slate-400 font-mono text-[11px]">{p.partNumber || "-"}</td>
                                            <td className="py-2 text-center text-slate-700 dark:text-slate-200">{p.quantity}</td>
                                            <td className="py-2 text-right text-slate-700 dark:text-slate-200">₹{Number(p.unitCost || 0).toLocaleString()}</td>
                                            <td className="py-2 text-right text-slate-900 dark:text-white font-semibold">₹{Number(p.totalCost || 0).toLocaleString()}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center text-xs font-bold">
                            <span className="text-slate-500 dark:text-slate-400">Total Parts Value:</span>
                            <span className="text-emerald-700 dark:text-emerald-300 font-mono text-sm">₹{Number(partsTotal || 0).toLocaleString()}</span>
                        </div>
                    </div>
                )}
                <div className="bg-gradient-to-br from-emerald-950/40 via-slate-900 to-slate-900 border border-emerald-200 dark:border-emerald-800/70 rounded-xl p-4">
                    <div className="flex items-center gap-2 pb-2 border-b border-emerald-900/50 mb-3">
                        <UserCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                        <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 font-mono">Customer Approval & Sign-Off Certificate</h3>
                    </div>
                    {approval ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <div>
                                <span className="text-slate-500 dark:text-slate-400">Approved By:</span>
                                <p className="text-slate-900 dark:text-white font-bold text-sm mt-0.5">{approval.signerName || customer?.name || "Customer"}</p>
                                <p className="text-slate-500 dark:text-slate-400 text-[11px]">Role: {approval.signerRole || "Customer"}</p>
                            </div>
                            <div className="sm:text-right">
                                <span className="text-slate-500 dark:text-slate-400">Verification Status:</span>
                                <div className="flex items-center sm:justify-end gap-1 text-emerald-700 dark:text-emerald-300 font-bold mt-0.5">
                                    <ShieldCheck className="w-4 h-4" />
                                    <span>OTP Secure Verified</span>
                                </div>
                                <p className="text-slate-500 dark:text-slate-400 text-[11px] font-mono mt-0.5">
                                    {approval.signedAt ? new Date(approval.signedAt).toLocaleString() : "Timestamp Recorded"}
                                </p>
                            </div>
                        </div>
                    ) : (
                        <p className="text-xs text-slate-500 dark:text-slate-400 italic">No customer approval recorded for this job.</p>
                    )}
                </div>
            </div>
        </Modal>
    );
};

export default ServiceReportModal;