import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, MapPin, Phone, MessageSquare, CheckCircle2, AlertCircle, Camera, Wrench, Plus, Trash2, ShieldCheck, FileText, Navigation, History, Save, RefreshCw, Sparkles, Receipt, CreditCard, Activity, Sliders, Mic, MicOff, PenTool, Eraser } from "lucide-react";
import technicianService from "../../services/technicianService";
import invoiceService from "../../services/invoiceService";
import paymentService from "../../services/paymentService";
import { partService } from "../../services/partService";
import { expenseService } from "../../services/expenseService";
import { Button, Badge, Loader, Alert, Modal } from "../../components/ui";
import { DynamicFieldRenderer } from "../../components/dynamic/DynamicFieldRenderer";
import { ServiceReportModal } from "../../components/serviceReport/ServiceReportModal";
import { CollectPaymentDrawer } from "../../components/invoices/CollectPaymentDrawer";
import { PaymentReceiptModal } from "../../components/invoices/PaymentReceiptModal";

export const TechnicianJobDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [job, setJob] = useState(null);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [error, setError] = useState(null);
    const [successMessage, setSuccessMessage] = useState(null);
    const [customFieldsData, setCustomFieldsData] = useState({});
    const [customFields, setCustomFields] = useState([]);
    const [fieldsSaving, setFieldsSaving] = useState(false);
    const [diagnosisNotes, setDiagnosisNotes] = useState("");
    const [workPerformed, setWorkPerformed] = useState("");
    const [notesSaving, setNotesSaving] = useState(false);
    const [showPartForm, setShowPartForm] = useState(false);
    const [partForm, setPartForm] = useState({ partName: "", partNumber: "", quantity: 1, unitCost: "" });
    const [partSaving, setPartSaving] = useState(false);
    const [otpValue, setOtpValue] = useState("");
    const [signerName, setSignerName] = useState("");
    const [devOtpHint, setDevOtpHint] = useState(null);
    const [otpCooldown, setOtpCooldown] = useState(0);
    const [reportModalOpen, setModalOpen] = useState(false);
    const [compiledReport, setCompiledReport] = useState(null);
    const [passportModalOpen, setPassportModalOpen] = useState(false);
    const [assetPassport, setAssetPassport] = useState(null);
    const [jobInvoice, setJobInvoice] = useState(null);
    const [invoiceLoading, setInvoiceLoading] = useState(false);
    const [techPaymentOpen, setTechPaymentOpen] = useState(false);
    const [techReceiptOpen, setTechReceiptOpen] = useState(false);
    const [techActiveReceipt, setTechActiveReceipt] = useState(null);
    const [catalogParts, setCatalogParts] = useState([]);
    const [selectedCatalogPartId, setSelectedCatalogPartId] = useState("");
    const [selectedPartObject, setSelectedPartObject] = useState(null);
    const [expenseCategories, setExpenseCategories] = useState([]);
    const [jobExpenses, setJobExpenses] = useState([]);
    const [expenseModalOpen, setExpenseModalOpen] = useState(false);
    const [expenseSaving, setExpenseSaving] = useState(false);
    const [expenseForm, setExpenseForm] = useState({
        categoryId: "",
        amount: "",
        expenseDate: new Date().toISOString().split("T")[0],
        description: "",
        noReceiptReason: "",
        receiptFile: null,
    });

    // Voice dictation state
    const [listeningField, setListeningField] = useState(null);
    const recognitionRef = useRef(null);

    // Digital touch signature pad state
    const [approvalTab, setApprovalTab] = useState("OTP");
    const canvasRef = useRef(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [hasDrawnSignature, setHasDrawnSignature] = useState(false);

    const handleToggleVoice = (field) => {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            alert("Speech recognition is not supported in this browser. Please use Chrome, Safari or Edge.");
            return;
        }

        if (listeningField === field) {
            if (recognitionRef.current) {
                try { recognitionRef.current.stop(); } catch {}
            }
            setListeningField(null);
            return;
        }

        try {
            if (recognitionRef.current) {
                try { recognitionRef.current.stop(); } catch {}
            }
            const recognition = new SpeechRecognition();
            recognition.continuous = true;
            recognition.interimResults = false;
            recognition.lang = "en-IN";

            recognition.onstart = () => {
                setListeningField(field);
            };

            recognition.onresult = (event) => {
                const transcript = Array.from(event.results)
                    .map((r) => r[0].transcript)
                    .join(" ");

                if (field === "diagnosis") {
                    setDiagnosisNotes((prev) => (prev ? `${prev} ${transcript}` : transcript));
                } else if (field === "work") {
                    setWorkPerformed((prev) => (prev ? `${prev} ${transcript}` : transcript));
                }
            };

            recognition.onerror = (e) => {
                console.warn("Speech recognition error:", e.error);
                setListeningField(null);
            };

            recognition.onend = () => {
                setListeningField(null);
            };

            recognitionRef.current = recognition;
            recognition.start();
        } catch (e) {
            setListeningField(null);
        }
    };

    const startDrawing = (e) => {
        if (e.cancelable) e.preventDefault();
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        const rect = canvas.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const x = (clientX - rect.left) * scaleX;
        const y = (clientY - rect.top) * scaleY;

        ctx.beginPath();
        ctx.moveTo(x, y);
        setIsDrawing(true);
        setHasDrawnSignature(true);
    };

    const draw = (e) => {
        if (!isDrawing) return;
        if (e.cancelable) e.preventDefault();
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        const rect = canvas.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const x = (clientX - rect.left) * scaleX;
        const y = (clientY - rect.top) * scaleY;

        ctx.lineTo(x, y);
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();
    };

    const stopDrawing = () => {
        if (!isDrawing) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        ctx.closePath();
        setIsDrawing(false);
    };

    const clearSignature = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        setHasDrawnSignature(false);
    };

    const handleSaveSignature = async (e) => {
        e.preventDefault();
        if (!hasDrawnSignature || !canvasRef.current) {
            setError("Please ask the customer to draw their signature on the pad.");
            return;
        }

        try {
            setActionLoading(true);
            setError(null);
            const signatureData = canvasRef.current.toDataURL("image/png");
            await technicianService.saveDigitalSignature(id, {
                signerName: signerName || job?.customer_name || "Customer",
                signatureData,
                notes: "On-site touch signature recorded by field technician",
            });
            setSuccessMessage("Customer digital signature recorded & signed off!");
            await fetchJobData();
        } catch (err) {
            setError(err.message || "Failed to save digital signature.");
        } finally {
            setActionLoading(false);
        }
    };

    const fetchJobInvoice = async () => {
        try {
            const res = await invoiceService.listInvoices({ jobId: id });
            const items = Array.isArray(res?.data) ? res.data : Array.isArray(res?.data?.data) ? res.data.data : [];
            if (items.length > 0) {
                const fullInv = await invoiceService.getInvoiceById(items[0].id);
                setJobInvoice(fullInv.data);
            }
        } catch (err) {
            console.error("Failed to load invoice for job:", err);
        }
    };

    const handleGenerateInvoice = async () => {
        try {
            setInvoiceLoading(true);
            const res = await invoiceService.generateFromJob(id);
            await invoiceService.finalizeInvoice(res.data.id);
            const fullInv = await invoiceService.getInvoiceById(res.data.id);
            setJobInvoice(fullInv.data);
            setTechPaymentOpen(true);
        } catch (err) {
            alert(err.message || "Failed to generate invoice");
        } finally {
            setInvoiceLoading(false);
        }
    };

    const fetchJobData = async () => {
        try {
            setLoading(true);
            setError(null);
            const res = await technicianService.getTechnicianJobById(id);
            const data = res?.data;
            setJob(data);
            if (data?.custom_fields_data) {
                setCustomFieldsData(data.custom_fields_data);
            }
            if (data?.customFields) {
                setCustomFields(data.customFields);
            }
            if (data?.executionRecord) {
                setDiagnosisNotes(data.executionRecord.diagnosisNotes || "");
                setWorkPerformed(data.executionRecord.workPerformed || "");
            }
            if (data?.status === "COMPLETED") {
                fetchJobInvoice();
            }
        } catch (err) {
            setError(err.message || "Failed to load job details.");
        } finally {
            setLoading(false);
        }
    };

    const handleCustomFieldChange = (key, val) => {
        setCustomFieldsData((prev) => ({
            ...prev,
            [key]: val,
        }));
    };

    const handleSaveCustomFields = async () => {
        try {
            setFieldsSaving(true);
            setError(null);
            await technicianService.updateCustomFields(id, customFieldsData);
            setSuccessMessage("Technical measurements saved successfully.");
            setTimeout(() => setSuccessMessage(null), 3500);
            const res = await technicianService.getTechnicianJobById(id);
            if (res?.data) {
                setJob(res.data);
                if (res.data.custom_fields_data) {
                    setCustomFieldsData(res.data.custom_fields_data);
                }
                if (res.data.customFields) {
                    setCustomFields(res.data.customFields);
                }
            }
        } catch (err) {
            setError(err.message || "Failed to save technical measurements.");
        } finally {
            setFieldsSaving(false);
        }
    };

    const fetchCatalogParts = async () => {
        try {
            const res = await partService.listParts({ isActive: "true", limit: 100 });
            const items = res?.data || res?.items || [];
            setCatalogParts(items);
        } catch (e) {
            console.error("Failed to load catalog parts:", e);
        }
    };

    const fetchExpenses = async () => {
        try {
            const [catRes, expRes] = await Promise.all([
                expenseService.getCategories(),
                expenseService.listExpenses({ jobId: id, limit: 50 })
            ]);
            setExpenseCategories(catRes?.data || catRes || []);
            setJobExpenses(expRes?.data || expRes?.items || []);
        } catch (e) {
            console.error("Failed to load expenses:", e);
        }
    };

    useEffect(() => {
        fetchJobData();
        fetchCatalogParts();
        fetchExpenses();
    }, [id]);

    useEffect(() => {
        if (otpCooldown > 0) {
            const timer = setTimeout(() => setOtpCooldown(otpCooldown - 1), 1000);
            return () => clearTimeout(timer);
        }
    }, [otpCooldown]);

    const handleLocationCapture = async (eventType) => {
        if (!navigator.geolocation) {
            setError("Geolocation is not supported by your mobile browser.");
            return;
        }

        setActionLoading(true);
        setError(null);

        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                try {
                    const { latitude, longitude, accuracy } = pos.coords;
                    await technicianService.recordLocationEvent(id, {
                        eventType,
                        latitude,
                        longitude,
                        accuracyMeters: accuracy,
                    });

                    if (eventType === "EN_ROUTE" && job.status === "ASSIGNED") {
                        await technicianService.updateJobStatus(id, { status: "EN_ROUTE" });
                    } else if (
                        eventType === "ARRIVED" &&
                        (job.status === "EN_ROUTE" || job.status === "ASSIGNED")
                    ) {
                        await technicianService.updateJobStatus(id, { status: "ON_SITE" });
                    }

                    setSuccessMessage(`GPS location for ${eventType} recorded successfully.`);
                    await fetchJobData();
                } catch (err) {
                    setError(err.message || `Failed to record ${eventType} location.`);
                } finally {
                    setActionLoading(false);
                }
            },
            (geoErr) => {
                setActionLoading(false);
                setError(`GPS Error: ${geoErr.message}. Please allow location access in your device settings.`);
            },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
        );
    };

    const handlePhotoUpload = async (stage, e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            setError("Please select a valid image file (JPEG, PNG, WebP).");
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            setError("Image file size must be under 10MB.");
            return;
        }

        setActionLoading(true);
        setError(null);

        const reader = new FileReader();
        reader.onload = async () => {
            try {
                const base64Data = reader.result;
                await technicianService.uploadMedia(id, {
                    stage,
                    base64Data,
                    originalFilename: file.name,
                    mimeType: file.type,
                });

                if (job.status === "ON_SITE" || job.status === "ASSIGNED") {
                    try {
                        await technicianService.updateJobStatus(id, {
                            status: "IN_PROGRESS",
                        });
                    } catch { }
                }

                setSuccessMessage(`${stage} evidence photo uploaded.`);
                await fetchJobData();
            } catch (err) {
                setError(err.message || "Failed to upload photo evidence.");
            } finally {
                setActionLoading(false);
            }
        };
        reader.onerror = () => {
            setActionLoading(false);
            setError("Failed to read image file.");
        };
        reader.readAsDataURL(file);
    };

    const handleDeleteMedia = async (mediaId) => {
        if (!window.confirm("Delete this evidence photo?")) return;
        try {
            setActionLoading(true);
            await technicianService.deleteMedia(id, mediaId);
            await fetchJobData();
            setSuccessMessage("Photo removed.");
        } catch (err) {
            setError(err.message || "Failed to delete photo.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleSaveExecution = async () => {
        try {
            setNotesSaving(true);
            setError(null);
            await technicianService.saveExecution(id, {
                diagnosisNotes,
                workPerformed,
            });
            setSuccessMessage("Execution summary saved.");
            await fetchJobData();
        } catch (err) {
            setError(err.message || "Failed to save execution notes.");
        } finally {
            setNotesSaving(false);
        }
    };

    const handleCatalogPartSelect = (partId) => {
        setSelectedCatalogPartId(partId);
        if (!partId || partId === "CUSTOM") {
            setSelectedPartObject(null);
            setPartForm({ partName: "", partNumber: "", quantity: 1, unitCost: "" });
            return;
        }

        const found = catalogParts.find((p) => p.id === partId);
        if (found) {
            setSelectedPartObject(found);
            setPartForm({
                partName: found.name,
                partNumber: found.partCode || found.part_code || "",
                quantity: 1,
                unitCost: found.sellingPrice != null ? found.sellingPrice : found.selling_price || 0,
            });
        }
    };

    const handleAddPart = async (e) => {
        e.preventDefault();
        if (!partForm.partName) {
            setError("Part name is required.");
            return;
        }

        try {
            setPartSaving(true);
            setError(null);
            await technicianService.addPart(id, {
                partId: selectedPartObject ? selectedPartObject.id : null,
                partName: partForm.partName,
                partNumber: partForm.partNumber,
                quantity: parseInt(partForm.quantity, 10) || 1,
                unitCost: parseFloat(partForm.unitCost) || 0,
            });
            setPartForm({ partName: "", partNumber: "", quantity: 1, unitCost: "" });
            setSelectedCatalogPartId("");
            setSelectedPartObject(null);
            setShowPartForm(false);
            setSuccessMessage("Part recorded and stock deducted.");
            await fetchJobData();
            await fetchCatalogParts();
        } catch (err) {
            setError(err.response?.data?.message || err.message || "Failed to record part.");
        } finally {
            setPartSaving(false);
        }
    };

    const handleReceiptFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = () => {
            setExpenseForm(prev => ({
                ...prev,
                receiptFile: {
                    base64Data: reader.result,
                    originalFilename: file.name,
                    mimeType: file.type || "image/jpeg",
                },
                noReceiptReason: "",
            }));
        };
        reader.readAsDataURL(file);
    };

    const handleCreateExpense = async (e) => {
        e.preventDefault();
        if (!expenseForm.categoryId) {
            setError("Expense category is required.");
            return;
        }
        if (!expenseForm.amount || parseFloat(expenseForm.amount) <= 0) {
            setError("Please provide a valid expense amount.");
            return;
        }
        if (!expenseForm.receiptFile && !expenseForm.noReceiptReason.trim()) {
            setError("Either a receipt photo or a mandatory reason for no receipt is required.");
            return;
        }

        try {
            setExpenseSaving(true);
            setError(null);
            await expenseService.createExpense({
                jobId: id,
                categoryId: expenseForm.categoryId,
                amount: parseFloat(expenseForm.amount),
                expenseDate: expenseForm.expenseDate,
                description: expenseForm.description,
                noReceiptReason: expenseForm.noReceiptReason || null,
                receiptFile: expenseForm.receiptFile || null,
            });
            setExpenseModalOpen(false);
            setExpenseForm({
                categoryId: "",
                amount: "",
                expenseDate: new Date().toISOString().split("T")[0],
                description: "",
                noReceiptReason: "",
                receiptFile: null,
            });
            setSuccessMessage("Expense submitted for admin review.");
            await fetchExpenses();
        } catch (err) {
            setError(err.response?.data?.message || err.message || "Failed to submit expense.");
        } finally {
            setExpenseSaving(false);
        }
    };

    const handleRequestOtp = async () => {
        try {
            setActionLoading(true);
            setError(null);
            const res = await technicianService.requestCustomerApproval(id);
            setOtpCooldown(60);
            if (res?.data?.devOtp) {
                setDevOtpHint(res.data.devOtp);
            }
            setSuccessMessage("Verification code requested. Sent to client contact.");
            await fetchJobData();
        } catch (err) {
            setError(err.message || "Failed to request customer OTP.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleVerifyOtp = async (e) => {
        e.preventDefault();
        if (!otpValue || otpValue.length !== 6) {
            setError("Please enter a 6-digit verification code.");
            return;
        }

        try {
            setActionLoading(true);
            setError(null);
            await technicianService.verifyCustomerApproval(id, {
                otp: otpValue,
                signerName: signerName || job?.customer_name || "Customer",
            });
            setSuccessMessage("Customer OTP verified & signed off!");
            setOtpValue("");
            await fetchJobData();
        } catch (err) {
            setError(err.message || "Invalid or expired OTP code.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleCompleteJob = async () => {
        if (
            !window.confirm("Are you ready to submit this job as COMPLETED and finalize the Digital Service Report?")
        ) {
            return;
        }

        try {
            setActionLoading(true);
            setError(null);
            await technicianService.updateJobStatus(id, { status: "COMPLETED" });
            setSuccessMessage("Job completed successfully! Official Service Proof generated.");
            await fetchJobData();
            handleViewReport();
        } catch (err) {
            setError( err.message || "Failed to complete job. Ensure all workflow requirements are met.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleViewReport = async () => {
        try {
            setActionLoading(true);
            const res = await technicianService.getServiceReport(id);
            setCompiledReport(res?.data);
            setModalOpen(true);
        } catch (err) {
            setError(err.message || "Could not load service report.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleViewAssetPassport = async (assetId) => {
        try {
            setActionLoading(true);
            const res = await technicianService.getAssetPassport(assetId);
            setAssetPassport(res?.data);
            setPassportModalOpen(true);
        } catch (err) {
            setError(err.message || "Could not load asset passport.");
        } finally {
            setActionLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center py-12">
                <Loader size="lg" />
                <p className="mt-4 text-xs text-slate-500 dark:text-slate-400 font-mono">Loading job workflow...</p>
            </div>
        );
    }

    if (!job) {
        return (
            <div className="text-center py-10 space-y-3">
                <AlertCircle className="w-10 h-10 text-red-700 dark:text-red-300 mx-auto" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Job not found</h3>
                <Button variant="outline" size="sm" onClick={() => navigate("/technician")}>Back to Today's Jobs</Button>
            </div>
        );
    }

    const { locationEvents = [], media = { before: [], after: [] }, partsUsed = [], approval, workflowProgress } = job;
    const arrivedEvent = locationEvents.find((e) => e.eventType === "ARRIVED");
    const enRouteEvent = locationEvents.find((e) => e.eventType === "EN_ROUTE");
    const isCompleted = job.status === "COMPLETED";
    const isApproved = Boolean(approval?.verifiedViaOtp || approval?.status === "APPROVED" || approval?.approval_method === "SIGNATURE");
    const canComplete = Boolean(arrivedEvent && media.before?.length > 0 && diagnosisNotes && media.after?.length > 0 && isApproved);

    const formatFieldValue = (val) => {
        if (val === undefined || val === null || val === "") return "—";
        if (typeof val === "boolean") return val ? "Yes" : "No";
        if (Array.isArray(val)) return val.join(", ");
        return String(val);
    };

    const POST_SERVICE_FIELD_KEYS = [
        "output_tds",
        "membrane_efficiency_percent",
        "final_running_pressure",
        "post_service_temp",
        "voc_compliance_passed",
        "final_system_test_passed",
        "active_alarms_cleared",
        "post_service_leak_check",
        "inverter_ac_output_kw",
        "grid_export_confirmed",
        "final_safety_status",
        "post_service_rpm",
        "final_temperature_c",
        "air_flow_cfm",
        "final_pressure",
        "final_voltage",
    ];

    const ON_SITE_FIELD_KEYS = [
        "current_pressure",
        "required_pressure",
        "standing_pressure_psi",
        "serial_number",
        "material_required",
        "safety_check_required",
    ];

    const postServiceFields = (customFields || []).filter(
        (f) => f.field_stage === "POST_SERVICE" || POST_SERVICE_FIELD_KEYS.includes(f.key),
    );

    const onSiteFields = (customFields || []).filter(
        (f) => (f.field_stage === "TECHNICIAN" || (ON_SITE_FIELD_KEYS.includes(f.key) && !POST_SERVICE_FIELD_KEYS.includes(f.key))) && !postServiceFields.some((pf) => pf.key === f.key),
    );

    const bookedSpecs = (customFields || []).filter(
        (f) => f.field_stage === "REQUEST" || (!postServiceFields.some((pf) => pf.key === f.key) && !onSiteFields.some((of) => of.key === f.key) && !POST_SERVICE_FIELD_KEYS.includes(f.key) && !ON_SITE_FIELD_KEYS.includes(f.key)),
    );

    const knownFieldKeys = new Set((customFields || []).map((f) => f.key));
    const additionalBookedSpecs = Object.entries(customFieldsData || {})
        .filter(
            ([k, v]) => !knownFieldKeys.has(k) && v !== undefined && v !== null && v !== "",
        )
        .map(([k]) => ({
            key: k,
            name: k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        }));

    const allBookedSpecs = [...bookedSpecs, ...additionalBookedSpecs];
    const readoutFields = [...onSiteFields, ...postServiceFields];

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
                <button onClick={() => navigate("/technician")} className="flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white py-1 px-2 -ml-2 rounded-lg transition-colors">
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                </button>
                <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-blue-700 dark:text-blue-300 font-bold">{job.job_number}</span>
                    {isCompleted ? (
                        <>
                            <button onClick={handleViewReport} className="flex items-center gap-1 text-xs font-semibold py-1 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer shadow-sm">
                                <FileText className="w-3.5 h-3.5" />
                                <span>Service Report</span>
                            </button>
                            <Badge variant="emerald" icon={CheckCircle2}>Completed</Badge>
                        </>
                    ) : (
                        <Badge variant="blue">{job.status}</Badge>
                    )}
                </div>
            </div>
            {error && (
                <Alert variant="error" onClose={() => setError(null)}>{error}</Alert>
            )}
            {successMessage && (
                <Alert variant="success" onClose={() => setSuccessMessage(null)}>{successMessage}</Alert>
            )}
            <div className="bg-gradient-to-b from-white to-slate-50 dark:from-slate-900 dark:to-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-lg space-y-3">
                <div>
                    <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-slate-500 dark:text-slate-400">Work Order #{job.job_number}</span>
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white mt-0.5 leading-snug">{job.title}</h2>
                    {job.description && (
                        <p className="text-xs text-slate-700 dark:text-slate-200 mt-1">{job.description}</p>
                    )}
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400">Customer:</span>
                        <span className="font-bold text-slate-900 dark:text-white">{job.customer_name || "N/A"}</span>
                    </div>
                    {job.asset_name && (
                        <div className="flex items-center justify-between">
                            <span className="text-slate-500 dark:text-slate-400">Asset:</span>
                            <div className="flex items-center gap-2">
                                <span className="font-medium text-blue-700 dark:text-blue-300 font-mono text-[11px]">{job.asset_name}</span>
                                {job.asset_id && (
                                    <button onClick={() => handleViewAssetPassport(job.asset_id)} className="text-[10px] text-blue-700 dark:text-blue-300 hover:text-blue-700 underline font-semibold flex items-center gap-0.5">
                                        <History className="w-3 h-3" /> Passport
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                    {job.address && (
                        <div className="flex items-start justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1 flex-shrink-0">
                                <MapPin className="w-3.5 h-3.5 text-red-700 dark:text-red-300" />
                                Location:
                            </span>
                            <span className="text-right text-slate-700 dark:text-slate-200 line-clamp-2">{job.address}</span>
                        </div>
                    )}
                </div>
                <div className="pt-2 flex items-center gap-2">
                    {job.customer_phone && (
                        <a href={`tel:${job.customer_phone}`} className="flex-1 py-2 px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors">
                            <Phone className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                            <span>Call</span>
                        </a>
                    )}
                    {job.customer_phone && (
                        <a 
                            href={`https://wa.me/${job.customer_phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Hello ${job.customer_name || ""}, I am your OpsPilot service technician for job #${job.job_number}.`)}`} 
                            target="_blank" 
                            rel="noreferrer" 
                            className="flex-1 py-2 px-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                            title="Chat on WhatsApp"
                        >
                            <MessageSquare className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                            <span>WhatsApp</span>
                        </a>
                    )}
                    {job.address && (
                        <a href={`https://maps.google.com/?q=${encodeURIComponent(job.address)}`} target="_blank" rel="noreferrer" className="flex-1 py-2 px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors">
                            <Navigation className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" />
                            <span>Maps</span>
                        </a>
                    )}
                </div>
            </div>
            {isCompleted && (
                <>
                    <div className="bg-gradient-to-r from-emerald-50 via-white to-white dark:from-emerald-950/60 dark:via-slate-900 dark:to-slate-900 border border-emerald-200 dark:border-emerald-800/70 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xl">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-center flex-shrink-0">
                                <CheckCircle2 className="w-6 h-6" />
                            </div>
                            <div>
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Job Completed & Audited</h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Digital service report and asset passport updated.</p>
                            </div>
                        </div>
                        <Button variant="primary" size="sm" onClick={handleViewReport} className="w-full sm:w-auto py-2.5 px-4 text-xs font-bold flex items-center justify-center gap-1.5 shadow-lg shadow-blue-600/30">
                            <FileText className="w-4 h-4" />
                            <span>View Service Proof</span>
                        </Button>
                    </div>
                    <div className="bg-gradient-to-r from-blue-50 via-white to-white dark:from-blue-950/60 dark:via-slate-900 dark:to-slate-900 border border-blue-200 dark:border-blue-800/70 rounded-2xl p-4 sm:p-5 space-y-3 shadow-xl">
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70 flex items-center justify-center flex-shrink-0">
                                    <Receipt className="w-5 h-5" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Invoice & On-Site Payment</h3>
                                        {jobInvoice?.status === "PAID" && (
                                            <Badge variant="emerald" size="sm">PAID</Badge>
                                        )}
                                        {jobInvoice?.status === "PENDING_PAYMENT" && (
                                            <Badge variant="amber" size="sm">₹{parseFloat(jobInvoice.balance_due).toFixed(2)} DUE</Badge>
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                        {jobInvoice
                                            ? `Invoice #${jobInvoice.invoice_number} • Total ₹${parseFloat(jobInvoice.total_amount).toFixed(2)}`
                                            : "Generate itemized billing for services and parts used."}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 w-full sm:w-auto">
                                {!jobInvoice ? (
                                    <Button variant="primary" size="sm" disabled={invoiceLoading} onClick={handleGenerateInvoice} className="w-full sm:w-auto py-2.5 px-4 text-xs font-bold flex items-center justify-center gap-1.5 shadow-lg shadow-blue-600/30">
                                        <Receipt className="w-4 h-4" />
                                        <span>Generate & Collect Payment</span>
                                    </Button>
                                ) : jobInvoice.status !== "PAID" ? (
                                    <Button variant="primary" size="sm"
                                        onClick={() => setTechPaymentOpen(true)} className="w-full sm:w-auto py-2.5 px-4 text-xs font-bold flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-600/30 bg-emerald-600 hover:bg-emerald-500">
                                        <CreditCard className="w-4 h-4" />
                                        <span>Collect ₹{parseFloat(jobInvoice.balance_due).toFixed(2)}</span>
                                    </Button>
                                ) : (
                                    <Button variant="outline" size="sm" className="w-full sm:w-auto py-2.5 px-4 text-xs font-bold border-slate-300 dark:border-slate-700 text-emerald-700 dark:text-emerald-300 flex items-center justify-center gap-1.5"
                                        onClick={async () => {
                                            const p = jobInvoice.payments?.[0];
                                            if (p) {
                                                const r = await paymentService.getReceipt(p.id);
                                                setTechActiveReceipt(r.data);
                                                setTechReceiptOpen(true);
                                            }
                                        }}
                                    >
                                        <Receipt className="w-4 h-4" />
                                        <span>View Payment Receipt</span>
                                    </Button>
                                )}
                            </div>
                        </div>
                    </div>
                </>
            )}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono block">
                    Service Proof Requirements (
                        {workflowProgress?.requirements?.hasCustomerApproval ? "Ready" : "Pending"}
                    )
                </span>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div
                        className={`p-2 rounded-lg border flex items-center gap-2 ${arrivedEvent
                            ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                            : "bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400"
                        }`}
                    >
                        <CheckCircle2 className={`w-3.5 h-3.5 ${arrivedEvent ? "text-emerald-700" : "text-slate-600 dark:text-slate-300"}`}/>
                        <span>1. GPS Arrival</span>
                    </div>
                    <div
                        className={`p-2 rounded-lg border flex items-center gap-2 ${media.before?.length > 0
                            ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                            : "bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400"
                        }`}
                    >
                        <CheckCircle2 className={`w-3.5 h-3.5 ${media.before?.length > 0 ? "text-emerald-700" : "text-slate-600 dark:text-slate-300"}`}/>
                        <span>2. Before Photo ({media.before?.length || 0})</span>
                    </div>
                    <div
                        className={`p-2 rounded-lg border flex items-center gap-2 ${diagnosisNotes
                            ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                            : "bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400"
                        }`}
                    >
                        <CheckCircle2 className={`w-3.5 h-3.5 ${diagnosisNotes ? "text-emerald-700" : "text-slate-600 dark:text-slate-300"}`}/>
                        <span>3. Diagnosis Notes</span>
                    </div>
                    <div
                        className={`p-2 rounded-lg border flex items-center gap-2 ${media.after?.length > 0
                            ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                            : "bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400"
                        }`}
                    >
                        <CheckCircle2 className={`w-3.5 h-3.5 ${media.after?.length > 0 ? "text-emerald-700" : "text-slate-600 dark:text-slate-300"}`}/>
                        <span>4. After Photo ({media.after?.length || 0})</span>
                    </div>
                    <div
                        className={`col-span-2 p-2 rounded-lg border flex items-center justify-between ${isApproved
                            ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                            : "bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400"
                        }`}
                    >
                        <div className="flex items-center gap-2">
                            <ShieldCheck className={`w-4 h-4 ${isApproved ? "text-emerald-700" : "text-slate-600 dark:text-slate-300"}`}/>
                            <span>5. Customer Sign-off (OTP / Signature)</span>
                        </div>
                        {isApproved ? (
                            <span className="font-bold text-[10px] text-emerald-700 dark:text-emerald-300">VERIFIED</span>
                        ) : (
                            <span className="font-mono text-[10px] text-amber-800 dark:text-amber-300">REQUIRED</span>
                        )}
                    </div>
                </div>
            </div>
            {(allBookedSpecs.length > 0 || readoutFields.length > 0) && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-4 shadow-md">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Sliders className="w-4 h-4 text-cyan-700" />
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Job Specifications & Technical Measurements</h3>
                        </div>
                        <span className="text-[11px] font-mono font-bold text-cyan-700 bg-cyan-50 border border-cyan-200 px-2 py-0.5 rounded-full">{job?.service_name || job?.industry_name || "Dynamic Fields"}</span>
                    </div>
                    {allBookedSpecs.length > 0 && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
                                <span className="text-slate-700 dark:text-slate-200">Booked Equipment & Service Specs</span>
                                <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 px-2 py-0.5 rounded">Captured at Booking</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {allBookedSpecs.map((field) => (
                                    <div key={field.key} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                                        <div className="text-slate-500 dark:text-slate-400 text-[11px] mb-1">{field.name}</div>
                                        <div className="font-semibold text-slate-900 dark:text-white break-words">{formatFieldValue(customFieldsData[field.key])}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                    {onSiteFields.length > 0 && (
                        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
                                <div className="flex items-center gap-1.5">
                                    <Activity className="w-3.5 h-3.5 text-cyan-700" />
                                    <span className="text-slate-700 dark:text-slate-200 font-semibold">On-Site Technical Readings & Verification</span>
                                </div>
                                {!isCompleted ? (
                                    <span className="text-[10px] bg-cyan-50 text-cyan-700 border border-cyan-200 px-2 py-0.5 rounded">Technician Entry</span>
                                ) : (
                                    <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-2 py-0.5 rounded">Finalized</span>
                                )}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {onSiteFields.map((field) => (
                                    <DynamicFieldRenderer key={field.key} field={field} value={customFieldsData[field.key]} onChange={handleCustomFieldChange} disabled={isCompleted || fieldsSaving}/>
                                ))}
                            </div>
                        </div>
                    )}
                    {postServiceFields.length > 0 && (
                        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                            <div className="flex items-center justify-between text-xs font-medium">
                                <div className="flex items-center gap-1.5">
                                    <Sparkles className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />
                                    <span className="text-emerald-700 dark:text-emerald-300 font-semibold">Post-Service Readout & Final Technical Verification</span>
                                </div>
                                {!isCompleted ? (
                                    <span className="text-[10px] bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 px-2 py-0.5 rounded font-mono">Required for Completion</span>
                                ) : (
                                    <span className="text-[10px] bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded font-mono">Verified & Complete</span>
                                )}
                            </div>
                            {customFieldsData.tds_level && customFieldsData.output_tds && (
                                <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-xs flex items-center justify-between">
                                    <span className="text-sky-700 font-medium">TDS Performance:</span>
                                    <span className="font-mono text-slate-900 dark:text-white">
                                        {customFieldsData.tds_level} ppm →{" "}
                                        <strong className="text-emerald-700 dark:text-emerald-300">
                                            {customFieldsData.output_tds} ppm
                                        </strong>{" "}
                                        (
                                        {(
                                            ((parseFloat(customFieldsData.tds_level) -
                                                parseFloat(customFieldsData.output_tds)) /
                                                parseFloat(customFieldsData.tds_level)) *
                                            100
                                        ).toFixed(1)}
                                        % drop)
                                    </span>
                                </div>
                            )}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {postServiceFields.map((field) => (
                                    <DynamicFieldRenderer key={field.key} field={field} value={customFieldsData[field.key]} onChange={handleCustomFieldChange} disabled={isCompleted || fieldsSaving}/>
                                ))}
                            </div>
                        </div>
                    )}
                    {!isCompleted &&
                        (onSiteFields.length > 0 || postServiceFields.length > 0) && (
                            <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-800">
                                <Button size="sm" variant="primary" onClick={handleSaveCustomFields} disabled={fieldsSaving} icon={Save}>
                                    {fieldsSaving ? "Saving Readings..." : "Save Technical Measurements"}
                                </Button>
                            </div>
                        )}
                </div>
            )}
            {!isCompleted && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-blue-700 dark:text-blue-300" />
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Step 1: Arrival & Location</h3>
                        </div>
                        {arrivedEvent && (
                            <Badge variant="emerald" size="sm" icon={CheckCircle2}>Arrived</Badge>
                        )}
                    </div>
                    {arrivedEvent ? (
                        <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-xs space-y-1">
                            <div className="flex items-center justify-between text-slate-700 dark:text-slate-200">
                                <span className="text-slate-500 dark:text-slate-400">Arrival Stamp:</span>
                                <span className="font-mono text-emerald-700 dark:text-emerald-300">{new Date(arrivedEvent.recordedAt).toLocaleTimeString()}</span>
                            </div>
                            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                                <span>Coordinates:</span>
                                <span> {arrivedEvent.latitude}, {arrivedEvent.longitude} (± {Math.round(arrivedEvent.accuracyMeters || 0)}m)</span>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            <p className="text-xs text-slate-500 dark:text-slate-400">Record your on-site arrival using device GPS coordinates.</p>
                            <div className="flex gap-2">
                                {!enRouteEvent && job.status === "ASSIGNED" && (
                                    <Button variant="outline" size="sm" disabled={actionLoading} onClick={() => handleLocationCapture("EN_ROUTE")}className="flex-1 text-xs py-2.5">Start Travel (En Route)</Button>
                                )}
                                <Button variant="primary" size="sm" disabled={actionLoading} onClick={() => handleLocationCapture("ARRIVED")} className="flex-1 text-xs py-2.5 font-bold shadow-lg shadow-blue-600/30">
                                    <MapPin className="w-3.5 h-3.5 mr-1 text-emerald-700 dark:text-emerald-300" />
                                    <span>Mark Arrived On-Site</span>
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            )}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Camera className="w-4 h-4 text-amber-800 dark:text-amber-300" />
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Step 2: Before Photos</h3>
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{media.before?.length || 0} captured</span>
                </div>
                {media.before && media.before.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {media.before.map((item) => (
                            <div key={item.id} className="relative group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 aspect-video bg-white dark:bg-slate-900">
                                <img src={item.fileUrl} alt="Before" className="w-full h-full object-cover"/>
                                {!isCompleted && (
                                    <button onClick={() => handleDeleteMedia(item.id)} className="absolute top-1.5 right-1.5 p-1 rounded-md bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 hover:text-slate-900 dark:hover:text-white border border-red-200 dark:border-red-800/70 transition-colors">
                                        <Trash2 className="w-3 h-3" />
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                )}
                {!isCompleted && (
                    <label className="flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-700 hover:border-slate-500 cursor-pointer text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors touch-manipulation">
                        <Camera className="w-4 h-4 text-amber-800 dark:text-amber-300" />
                        <span>Take / Upload Before Photo</span>
                        <input type="file" accept="image/*" capture="environment" disabled={actionLoading} onChange={(e) => handlePhotoUpload("BEFORE", e)} className="hidden"/>
                    </label>
                )}
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Wrench className="w-4 h-4 text-blue-700 dark:text-blue-300" />
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Step 3: Diagnosis & Work Summary</h3>
                    </div>
                    {diagnosisNotes && (
                        <Badge variant="emerald" size="sm">Documented</Badge>
                    )}
                </div>
                <div className="space-y-3">
                    <div>
                        <div className="flex items-center justify-between mb-1">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-200">Diagnostic Assessment & Issue Found</label>
                            {!isCompleted && (
                                <button
                                    type="button"
                                    onClick={() => handleToggleVoice("diagnosis")}
                                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold flex items-center gap-1 transition-all ${listeningField === "diagnosis"
                                        ? "bg-red-500 text-white animate-pulse shadow-md shadow-red-500/40"
                                        : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200"
                                    }`}
                                    title="Voice Dictation: speak to type"
                                >
                                    {listeningField === "diagnosis" ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3 text-red-700 dark:text-red-300" />}
                                    <span>{listeningField === "diagnosis" ? "Stop Listening" : "Voice Dictate"}</span>
                                </button>
                            )}
                        </div>
                        {listeningField === "diagnosis" && (
                            <div className="mb-1 text-[11px] text-red-700 dark:text-red-300 font-mono animate-pulse flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-red-400" />
                                <span>Listening... speak now into microphone</span>
                            </div>
                        )}
                        <textarea rows={2} disabled={isCompleted || notesSaving} value={diagnosisNotes} onChange={(e) => setDiagnosisNotes(e.target.value)} placeholder="Describe issue found on-site, test readings, compressor status..."
                            className="w-full p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors disabled:opacity-75"
                        />
                    </div>
                    <div>
                        <div className="flex items-center justify-between mb-1">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-200">Work Performed & Corrective Actions</label>
                            {!isCompleted && (
                                <button
                                    type="button"
                                    onClick={() => handleToggleVoice("work")}
                                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold flex items-center gap-1 transition-all ${listeningField === "work"
                                        ? "bg-red-500 text-white animate-pulse shadow-md shadow-red-500/40"
                                        : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200"
                                    }`}
                                    title="Voice Dictation: speak to type"
                                >
                                    {listeningField === "work" ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3 text-red-700 dark:text-red-300" />}
                                    <span>{listeningField === "work" ? "Stop Listening" : "Voice Dictate"}</span>
                                </button>
                            )}
                        </div>
                        {listeningField === "work" && (
                            <div className="mb-1 text-[11px] text-red-700 dark:text-red-300 font-mono animate-pulse flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-red-400" />
                                <span>Listening... speak now into microphone</span>
                            </div>
                        )}
                        <textarea rows={2} disabled={isCompleted || notesSaving} value={workPerformed} onChange={(e) => setWorkPerformed(e.target.value)} placeholder="Details of cleaning, gas recharge, capacitor replacement, testing..."
                            className="w-full p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-colors disabled:opacity-75"
                        />
                    </div>
                    {!isCompleted && (
                        <Button variant="outline" size="sm" disabled={notesSaving} onClick={handleSaveExecution} className="w-full text-xs py-2 flex items-center justify-center gap-1.5">
                            <Save className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" />
                            <span>{notesSaving ? "Saving..." : "Save Diagnosis Notes"}</span>
                        </Button>
                    )}
                </div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Wrench className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Step 4: Parts Utilized ({partsUsed.length})</h3>
                    </div>
                    {!isCompleted && !showPartForm && (
                        <Button variant="outline" size="sm" onClick={() => setShowPartForm(true)} className="text-xs py-1 px-2.5 flex items-center gap-1">
                            <Plus className="w-3 h-3 text-emerald-700 dark:text-emerald-300" /> Add Part
                        </Button>
                    )}
                </div>
                {showPartForm && (
                    <form onSubmit={handleAddPart} className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
                        <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">Record Replacement Part</span>
                        <div>
                            <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">Select from Parts Catalog</label>
                            <select value={selectedCatalogPartId} onChange={(e) => handleCatalogPartSelect(e.target.value)}
                                className="w-full p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white outline-none focus:border-blue-500"
                            >
                                <option value="">-- Choose from Catalog --</option>
                                <option value="CUSTOM">+ Enter Custom / Ad-hoc Part</option>
                                {catalogParts.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.name} ({p.partCode || p.part_code}) — In Stock: {p.currentStock ?? p.current_stock} {p.unit || "PCS"} — ₹{p.sellingPrice ?? p.selling_price}
                                    </option>
                                ))}
                            </select>
                        </div>
                        {selectedPartObject && (selectedPartObject.currentStock <= (selectedPartObject.lowStockThreshold || 5)) && (
                            <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                                <AlertCircle className="w-3.5 h-3.5 text-amber-800 dark:text-amber-300 shrink-0" />
                                <span>
                                    <strong>Low stock alert:</strong> Only {selectedPartObject.currentStock} {selectedPartObject.unit || "PCS"} left in inventory!
                                </span>
                            </div>
                        )}
                        <div className="grid grid-cols-2 gap-2">
                            <input type="text" placeholder="Part Name (e.g. Capacitor 45uF)" value={partForm.partName} required
                                className="col-span-2 p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-500"
                                onChange={(e) => setPartForm({ ...partForm, partName: e.target.value })}
                            />
                            <input type="text" placeholder="Part # / Code" value={partForm.partNumber}
                                className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-500"
                                onChange={(e) => setPartForm({ ...partForm, partNumber: e.target.value })}
                            />
                            <input type="number" min="1" placeholder="Quantity" value={partForm.quantity}
                                className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-500"
                                onChange={(e) => setPartForm({ ...partForm, quantity: e.target.value })}
                            />
                            <input type="number" step="0.01" placeholder="Selling Price (₹)" value={partForm.unitCost}
                                className="col-span-2 p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-500"
                                onChange={(e) => setPartForm({ ...partForm, unitCost: e.target.value })}
                            />
                        </div>
                        <div className="flex gap-2 pt-1">
                            <Button type="button" variant="outline" size="sm" onClick={() => setShowPartForm(false)} className="flex-1 text-xs py-1.5">Cancel</Button>
                            <Button type="submit" variant="primary" size="sm" disabled={partSaving} className="flex-1 text-xs py-1.5 font-bold">{partSaving ? "Saving..." : "Add Part"}</Button>
                        </div>
                    </form>
                )}
                {partsUsed.length > 0 ? (
                    <div className="space-y-1.5">
                        {partsUsed.map((p) => (
                            <div key={p.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                                <div>
                                    <span className="font-semibold text-slate-900 dark:text-white block">{p.part_name || p.partName}</span>
                                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Qty: {p.quantity} {p.part_number && `• #${p.part_number}`}</span>
                                </div>
                                <div className="text-right font-mono text-emerald-700 dark:text-emerald-300 font-semibold">
                                    ₹{Number(p.total_cost || p.totalCost || 0).toLocaleString()}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400 italic">No replacement parts logged for this job.</p>
                )}
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Receipt className="w-4 h-4 text-amber-800 dark:text-amber-300" />
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Job Field Expenses ({jobExpenses.length})</h3>
                    </div>
                    {!isCompleted && (
                        <Button variant="outline" size="sm" onClick={() => setExpenseModalOpen(true)}
                            className="text-xs py-1 px-2.5 flex items-center gap-1 border-amber-500/40 text-amber-800 dark:text-amber-300 hover:bg-amber-500/10"
                        >
                            <Plus className="w-3 h-3 text-amber-800 dark:text-amber-300" /> Add Expense
                        </Button>
                    )}
                </div>
                {jobExpenses.length > 0 ? (
                    <div className="space-y-1.5">
                        {jobExpenses.map((exp) => (
                            <div key={exp.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="font-semibold text-slate-900 dark:text-white">{exp.categoryName || exp.category_name || "Expense"}</span>
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                                            exp.status === "APPROVED"
                                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                                : exp.status === "REJECTED"
                                                ? "bg-red-50 text-red-700 border border-red-200"
                                                : "bg-amber-50 text-amber-800 border border-amber-200"
                                        }`}>
                                            {exp.status}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                        {exp.description || (exp.noReceiptReason ? `Reason: ${exp.noReceiptReason}` : "Receipt attached")}
                                    </p>
                                </div>
                                <div className="text-right font-mono text-amber-800 dark:text-amber-300 font-semibold">
                                    ₹{parseFloat(exp.amount).toFixed(2)}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400 italic">No field expenses submitted for this job yet.</p>
                )}
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Camera className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Step 5: After Photos (Resolution Proof)</h3>
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">{media.after?.length || 0} captured</span>
                </div>
                {media.after && media.after.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {media.after.map((item) => (
                            <div key={item.id} className="relative group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 aspect-video bg-white dark:bg-slate-900">
                                <img src={item.fileUrl} alt="After" className="w-full h-full object-cover"/>
                                {!isCompleted && (
                                    <button onClick={() => handleDeleteMedia(item.id)} className="absolute top-1.5 right-1.5 p-1 rounded-md bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 hover:text-slate-900 dark:hover:text-white border border-red-200 dark:border-red-800/70 transition-colors">
                                        <Trash2 className="w-3 h-3" />
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                )}
                {!isCompleted && (
                    <label className="flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-700 hover:border-slate-500 cursor-pointer text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors touch-manipulation">
                        <Camera className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                        <span>Take / Upload After Photo</span>
                        <input type="file" accept="image/*" capture="environment" disabled={actionLoading} onChange={(e) => handlePhotoUpload("AFTER", e)} className="hidden"/>
                    </label>
                )}
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Step 6: Customer Sign-off & Sign / OTP</h3>
                    </div>
                    {isApproved && (
                        <Badge variant="emerald" size="sm" icon={CheckCircle2}>Signed Off</Badge>
                    )}
                </div>
                {isApproved ? (
                    <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-slate-500 dark:text-slate-400">Signed By:</span>
                            <span className="font-bold text-slate-900 dark:text-white">{approval?.signerName || approval?.signer_name || job?.customer_name}</span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-slate-500 dark:text-slate-400">Verified Timestamp:</span>
                            <span className="font-mono text-emerald-700 dark:text-emerald-300">
                                {new Date(approval?.signedAt || approval?.approved_at || approval?.created_at || Date.now()).toLocaleString()}
                            </span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-slate-500 dark:text-slate-400">Method:</span>
                            <span className="text-slate-800 dark:text-slate-100 font-medium">
                                {approval?.approval_method === "SIGNATURE" || approval?.signature_url
                                    ? "✍️ Touch Canvas Digital Signature"
                                    : "📱 6-Digit OTP Authenticated (Redis)"}
                            </span>
                        </div>
                        {approval?.signature_url && (
                            <div className="pt-2 border-t border-emerald-200 dark:border-emerald-800/70">
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 block mb-1">Customer Signature Record:</span>
                                <div className="bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200 dark:border-slate-800 inline-block">
                                    <img
                                        src={approval.signature_url}
                                        alt="Customer Signature"
                                        className="h-12 max-w-[220px] object-contain invert hue-rotate-180"
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="space-y-3">
                        <div className="flex rounded-xl bg-white dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800 text-xs font-semibold">
                            <button
                                type="button"
                                onClick={() => setApprovalTab("OTP")}
                                className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                                    approvalTab === "OTP"
                                        ? "bg-blue-600 text-white shadow-sm"
                                        : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                }`}
                            >
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>SMS / OTP</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setApprovalTab("SIGNATURE")}
                                className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                                    approvalTab === "SIGNATURE"
                                        ? "bg-blue-600 text-white shadow-sm"
                                        : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                }`}
                            >
                                <PenTool className="w-3.5 h-3.5" />
                                <span>Digital Signature</span>
                            </button>
                        </div>

                        {approvalTab === "OTP" ? (
                            <div className="space-y-3">
                                <p className="text-xs text-slate-500 dark:text-slate-400">Generate a 6-digit OTP code sent to the customer for on-site authorization.</p>
                                {devOtpHint && (
                                    <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/70 flex items-center justify-between text-xs">
                                        <span className="text-blue-700 dark:text-blue-300 font-medium">Demo/Dev Mode OTP:</span>
                                        <span className="font-mono font-black text-sm text-amber-800 dark:text-amber-300 tracking-widest">{devOtpHint}</span>
                                    </div>
                                )}
                                <div className="flex gap-2">
                                    <Button variant="outline" size="sm" disabled={actionLoading || otpCooldown > 0} onClick={handleRequestOtp} className="w-full text-xs py-2.5 flex items-center justify-center gap-1.5">
                                        <RefreshCw className={`w-3.5 h-3.5 text-blue-700 ${otpCooldown > 0 ? "animate-spin" : ""}`} />
                                        <span>{otpCooldown > 0 ? `Resend Code in ${otpCooldown}s` : "Request Customer OTP"}</span>
                                    </Button>
                                </div>
                                <form onSubmit={handleVerifyOtp} className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <input type="text" placeholder="Customer Signer Name (Optional)" value={signerName} onChange={(e) => setSignerName(e.target.value)} className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-500"/>
                                        <input type="text" maxLength={6} pattern="[0-9]*" inputMode="numeric" placeholder="6-Digit OTP (e.g. 123456)" value={otpValue}
                                            onChange={(e) => setOtpValue(e.target.value.replace(/\D/g, ""))}
                                            className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-500 font-mono tracking-widest text-center"
                                        />
                                    </div>
                                    <Button type="submit" variant="primary" size="sm" disabled={actionLoading || otpValue.length !== 6} className="w-full text-xs py-2.5 font-bold shadow-lg shadow-emerald-950">
                                        <ShieldCheck className="w-4 h-4 mr-1 text-emerald-700 dark:text-emerald-300" />
                                        <span>Verify OTP & Sign Off</span>
                                    </Button>
                                </form>
                            </div>
                        ) : (
                            <form onSubmit={handleSaveSignature} className="space-y-3">
                                <p className="text-xs text-slate-500 dark:text-slate-400">Ask the customer to sign directly on the touch canvas below to confirm service satisfaction.</p>
                                <input
                                    type="text"
                                    placeholder="Customer Signer Name (e.g. Ramesh Patel)"
                                    value={signerName}
                                    onChange={(e) => setSignerName(e.target.value)}
                                    className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-500"
                                />
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                                        <span className="flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
                                            <PenTool className="w-3.5 h-3.5 text-blue-700 dark:text-blue-300" />
                                            Customer Touch Signature Canvas:
                                        </span>
                                        <button
                                            type="button"
                                            onClick={clearSignature}
                                            className="inline-flex items-center gap-1 text-[11px] text-rose-700 dark:text-rose-300 hover:text-rose-700 font-semibold px-2 py-0.5 rounded hover:bg-rose-50 transition-colors"
                                        >
                                            <Eraser className="w-3 h-3" />
                                            <span>Clear Pad</span>
                                        </button>
                                    </div>
                                    <div className="relative border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-900 touch-none">
                                        <canvas
                                            ref={canvasRef}
                                            width={600}
                                            height={180}
                                            className="w-full h-36 bg-white dark:bg-slate-900 cursor-crosshair block"
                                            onMouseDown={startDrawing}
                                            onMouseMove={draw}
                                            onMouseUp={stopDrawing}
                                            onMouseLeave={stopDrawing}
                                            onTouchStart={startDrawing}
                                            onTouchMove={draw}
                                            onTouchEnd={stopDrawing}
                                        />
                                        {!hasDrawnSignature && (
                                            <div className="absolute inset-0 pointer-events-none flex items-center justify-center text-slate-600 dark:text-slate-300 text-xs italic select-none">
                                                Sign here with finger or stylus...
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <Button
                                    type="submit"
                                    variant="primary"
                                    size="sm"
                                    disabled={actionLoading || !hasDrawnSignature}
                                    className="w-full text-xs py-2.5 font-bold bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg shadow-emerald-950"
                                >
                                    <CheckCircle2 className="w-4 h-4 mr-1 text-slate-900 dark:text-white" />
                                    <span>Accept Signature & Sign Off</span>
                                </Button>
                            </form>
                        )}
                    </div>
                )}
            </div>
            {!isCompleted && (
                <div className="pt-2">
                    {canComplete ? (
                        <Button variant="primary" size="lg" disabled={actionLoading} onClick={handleCompleteJob}
                            className="w-full py-3.5 text-sm font-extrabold shadow-xl shadow-blue-600/40 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 flex items-center justify-center gap-2 touch-manipulation"
                        >
                            <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-300" />
                            <span>Submit & Complete Job</span>
                        </Button>
                    ) : (
                        <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-1">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">Completion Locked</span>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">Complete all requirements above (GPS Arrival, Before Photo, Diagnosis, After Photo, and Customer OTP) to finalize this service record.</p>
                        </div>
                    )}
                </div>
            )}
            <ServiceReportModal isOpen={reportModalOpen} onClose={() => setModalOpen(false)} report={compiledReport}/>
            {assetPassport && (
                <Modal isOpen={passportModalOpen} onClose={() => setPassportModalOpen(false)} title={`Asset Passport: ${assetPassport.asset?.name || "Equipment"}`} maxWidth="2xl">
                    <div className="space-y-4 max-h-[75vh] overflow-y-auto text-xs">
                        <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1">
                            <div className="flex justify-between">
                                <span className="text-slate-500 dark:text-slate-400">Serial Number:</span>
                                <span className="font-mono text-slate-900 dark:text-white font-semibold">{assetPassport.asset?.serialNumber || "N/A"}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500 dark:text-slate-400">Model:</span>
                                <span className="text-slate-700 dark:text-slate-200">{assetPassport.asset?.modelNumber || "N/A"}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500 dark:text-slate-400">Total Services Performed:</span>
                                <span className="font-bold text-emerald-700 dark:text-emerald-300 font-mono">{assetPassport.summary?.totalServices || 0}</span>
                            </div>
                        </div>
                        <div>
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-mono mb-2">Service History Timeline</h4>
                            {assetPassport.history && assetPassport.history.length > 0 ? (
                                <div className="space-y-2">
                                    {assetPassport.history.map((h) => (
                                        <div key={h.id} className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                                            <div className="flex justify-between items-center">
                                                <span className="font-bold text-slate-900 dark:text-white">{h.eventType}</span>
                                                <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">{new Date(h.recordedAt).toLocaleDateString()}</span>
                                            </div>
                                            <p className="text-slate-700 dark:text-slate-200">{h.workPerformed || h.diagnosisNotes || "Service completed."}</p>
                                            {h.partsUsed && h.partsUsed.length > 0 && (
                                                <div className="text-[10px] text-emerald-700 dark:text-emerald-300 font-mono">Parts: {h.partsUsed.map((p) => p.partName).join(", ")}</div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-slate-500 dark:text-slate-400 italic">No past service history logged for this asset.</p>
                            )}
                        </div>
                    </div>
                </Modal>
            )}
            <Modal isOpen={expenseModalOpen} title="Submit Field Expense Claim"
                onClose={() => {
                    if (!expenseSaving) setExpenseModalOpen(false);
                }}
            >
                <form onSubmit={handleCreateExpense} className="space-y-3.5 text-left">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">
                            Expense Category *
                        </label>
                        <select value={expenseForm.categoryId} required onChange={(e) => setExpenseForm({ ...expenseForm, categoryId: e.target.value })}
                            className="w-full text-xs p-2.5 border border-slate-300 dark:border-slate-700 rounded-lg outline-none bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                        >
                            <option value="">-- Choose Category --</option>
                            {expenseCategories.map((c) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                        </select>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">
                                Amount (₹) *
                            </label>
                            <input type="number" step="0.01" min="0.01" required placeholder="e.g. 250.00" value={expenseForm.amount}
                                onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                                className="w-full text-xs p-2.5 border border-slate-300 dark:border-slate-700 rounded-lg outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">
                                Expense Date *
                            </label>
                            <input type="date" required value={expenseForm.expenseDate}
                                onChange={(e) => setExpenseForm({ ...expenseForm, expenseDate: e.target.value })}
                                className="w-full text-xs p-2.5 border border-slate-300 dark:border-slate-700 rounded-lg outline-none"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">
                            Description / Notes
                        </label>
                        <input type="text" placeholder="e.g. Fuel for transit to customer site, parking toll..." value={expenseForm.description}
                            onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
                            className="w-full text-xs p-2.5 border border-slate-300 dark:border-slate-700 rounded-lg outline-none"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">
                            Receipt Photo {expenseForm.receiptFile ? "(Attached)" : "(Optional)"}
                        </label>
                        <input type="file" accept="image/*" onChange={handleReceiptFileUpload}
                            className="w-full text-xs text-slate-500 dark:text-slate-400 file:mr-2 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                        />
                        {expenseForm.receiptFile && (
                            <div className="mt-2 flex items-center justify-between p-2 rounded bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-100 text-xs text-indigo-700 dark:text-indigo-300">
                                <span>{expenseForm.receiptFile.originalFilename}</span>
                                <button type="button"
                                    onClick={() => setExpenseForm({ ...expenseForm, receiptFile: null })}
                                    className="text-red-500 hover:text-red-700 text-xs font-semibold"
                                >
                                    Remove
                                </button>
                            </div>
                        )}
                    </div>
                    {!expenseForm.receiptFile && (
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">
                                Reason for No Receipt *
                            </label>
                            <textarea rows={2} required
                                placeholder="Explain why receipt is not available (e.g. Local roadside vendor, cash toll without slip)..."
                                value={expenseForm.noReceiptReason} onChange={(e) => setExpenseForm({ ...expenseForm, noReceiptReason: e.target.value })}
                                className="w-full text-xs p-2.5 border border-slate-300 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-amber-500"
                            />
                        </div>
                    )}
                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="secondary" disabled={expenseSaving} onClick={() => setExpenseModalOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" variant="primary" disabled={expenseSaving}>
                            {expenseSaving ? "Submitting..." : "Submit Claim"}
                        </Button>
                    </div>
                </form>
            </Modal>
            <CollectPaymentDrawer invoice={jobInvoice} isOpen={techPaymentOpen} onClose={() => setTechPaymentOpen(false)}
                onPaymentSuccess={async (result) => {
                    setTechPaymentOpen(false);
                    await fetchJobInvoice();
                    const pId = result?.payment?.id || result?.paymentId;
                    if (pId) {
                        try {
                            const r = await paymentService.getReceipt(pId);
                            setTechActiveReceipt(r.data);
                            setTechReceiptOpen(true);
                        } catch (e) {
                            console.error(e);
                        }
                    }
                }}
            />
            <PaymentReceiptModal receipt={techActiveReceipt} isOpen={techReceiptOpen} onClose={() => setTechReceiptOpen(false)}/>
        </div>
    );
};

export default TechnicianJobDetail;