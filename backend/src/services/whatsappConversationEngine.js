const { query } = require('../config/db');
const aiIntentService = require('./aiIntentService');
const { getBookingFieldsForBusiness } = require('../config/whatsappBookingFields');
const serviceRequestService = require('./serviceRequestService');

const SESSION_TTL_MS = 30 * 60 * 1000;

const CONVERSATION_STATES = {
    INITIAL: 'INITIAL',
    BOOKING_FLOW: 'BOOKING_FLOW',
    SERVICE_SELECTION: 'SERVICE_SELECTION',
    CUSTOMER_DETAILS: 'CUSTOMER_DETAILS',
    LOCATION_REQUIRED: 'LOCATION_REQUIRED',
    DATE_SELECTION: 'DATE_SELECTION',
    TIME_SELECTION: 'TIME_SELECTION',
    AVAILABILITY_CHECK: 'AVAILABILITY_CHECK',
    CONFIRMATION_REQUIRED: 'CONFIRMATION_REQUIRED',
    BOOKING_COMPLETED: 'BOOKING_COMPLETED',
    HUMAN_HANDOFF: 'HUMAN_HANDOFF',
    RESOLVED: 'RESOLVED',
};

const MID_FLOW_STATES = new Set([
    CONVERSATION_STATES.BOOKING_FLOW,
    CONVERSATION_STATES.SERVICE_SELECTION,
    CONVERSATION_STATES.CUSTOMER_DETAILS,
    CONVERSATION_STATES.LOCATION_REQUIRED,
    CONVERSATION_STATES.DATE_SELECTION,
    CONVERSATION_STATES.TIME_SELECTION,
    CONVERSATION_STATES.AVAILABILITY_CHECK,
    CONVERSATION_STATES.CONFIRMATION_REQUIRED,
]);

const LOCALES = {
    en: {
        menu: (orgName) =>
            `How can ${orgName} help you today?\n1. Book a service\n2. Check booking status\n3. Reschedule or cancel booking\n4. View invoices or pay\n5. Track technician\n6. Talk to human support`,
        expired: 'Your previous session expired. Let us start fresh.',
        askService: (list) => `Please reply with the service number or name:\n${list}`,
        askName: 'Please share your full name for this booking.',
        askLocation: 'Please share your service address or WhatsApp location pin.',
        askDate: 'Which date would you prefer? (e.g., today, tomorrow, or YYYY-MM-DD)',
        askTime: 'Which time slot works best? (Morning 9-12, Afternoon 12-4, Evening 4-7, or HH:MM)',
        confirmPrompt: (ctx) =>
            `Please confirm your booking:\n• Service: ${ctx.serviceName}\n• Address: ${ctx.location}\n• Date: ${ctx.preferredDate}\n• Time: ${ctx.preferredTime}\n\nReply YES to confirm or NO to cancel.`,
        cancelledFlow: 'Booking draft cancelled. Reply anytime if you need help.',
        bookingCreated: (reqNum, svc, orgName) =>
            `✅ Booking *${reqNum}* confirmed for *${svc}* with ${orgName}. Our team will assign a technician shortly!`,
        noActiveBookings: (orgName) => `You have no active bookings with ${orgName}.`,
        invalidChoice: 'I did not catch that clearly. Please reply with a valid option or type "Support" for a human agent.',
    },
    gu: {
        menu: (orgName) =>
            `${orgName} આપની કેવી રીતે મદદ કરી શકે?\n1. સર્વિસ બુક કરો\n2. બુકિંગ સ્ટેટસ જુઓ\n3. બુકિંગ બદલો અથવા રદ કરો\n4. બિલ / પેમેન્ટ જુઓ\n5. ટેક્નિશિયન ટ્રેક કરો\n6. સપોર્ટ સાથે વાત કરો`,
        expired: 'તમારું જૂનું સત્ર સમાપ્ત થઈ ગયું છે. ચાલો ફરીથી શરૂ કરીએ.',
        askService: (list) => `કૃપા કરીને સર્વિસનો નંબર અથવા નામ મોકલો:\n${list}`,
        askName: 'કૃપા કરીને બુકિંગ માટે તમારું પૂરું નામ જણાવો.',
        askLocation: 'કૃપા કરીને તમારું સરનામું અથવા WhatsApp લોકેશન મોકલો.',
        askDate: 'તમને કઈ તારીખ અનુકૂળ રહેશે? (દા.ત., today, tomorrow, અથવા YYYY-MM-DD)',
        askTime: 'કયો સમય અનુકૂળ રહેશે? (Morning, Afternoon, Evening, અથવા HH:MM)',
        confirmPrompt: (ctx) =>
            `કૃપા કરીને તમારી વિગતો કન્ફર્મ કરો:\n• સર્વિસ: ${ctx.serviceName}\n• સરનામું: ${ctx.location}\n• તારીખ: ${ctx.preferredDate}\n• સમય: ${ctx.preferredTime}\n\nકન્ફર્મ કરવા YES અથવા રદ કરવા NO લખો.`,
        cancelledFlow: 'બુકિંગ રદ કરવામાં આવ્યું છે. મદદ માટે ફરી મેસેજ કરો.',
        bookingCreated: (reqNum, svc, orgName) =>
            `✅ ${orgName} સાથે *${svc}* માટે તમારું બુકિંગ *${reqNum}* કન્ફર્મ થઈ ગયું છે!`,
        noActiveBookings: (orgName) => `${orgName} સાથે તમારું કોઈ સક્રિય બુકિંગ નથી.`,
        invalidChoice: 'કૃપા કરીને યોગ્ય વિકલ્પ પસંદ કરો અથવા મદદ માટે "Support" લખો.',
    },
    hi: {
        menu: (orgName) =>
            `${orgName} आपकी कैसे मदद कर सकता है?\n1. सर्विस बुक करें\n2. बुकिंग स्टेटस देखें\n3. बुकिंग बदलें या रद्द करें\n4. बिल / पेमेंट देखें\n5. टेक्नीशियन ट्रैक करें\n6. सपोर्ट से बात करें`,
        expired: 'आपका पिछला सत्र समाप्त हो गया है। आइए फिर से शुरू करें।',
        askService: (list) => `कृपया सर्विस का नंबर या नाम लिखें:\n${list}`,
        askName: 'कृपया बुकिंग के लिए अपना पूरा नाम बताएं।',
        askLocation: 'कृपया अपना पता या WhatsApp लोकेशन भेजें।',
        askDate: 'आपको कौन सी तारीख सही रहेगी? (जैसे today, tomorrow, या YYYY-MM-DD)',
        askTime: 'कौन सा समय सही रहेगा? (Morning, Afternoon, Evening, या HH:MM)',
        confirmPrompt: (ctx) =>
            `कृपया अपनी बुकिंग कन्फर्म करें:\n• सर्विस: ${ctx.serviceName}\n• पता: ${ctx.location}\n• तारीख: ${ctx.preferredDate}\n• समय: ${ctx.preferredTime}\n\nकन्फर्म करने के लिए YES या रद्द करने के लिए NO लिखें।`,
        cancelledFlow: 'बुकिंग रद्द कर दी गई है। सहायता के लिए कभी भी संदेश भेजें।',
        bookingCreated: (reqNum, svc, orgName) =>
            `✅ ${orgName} के साथ *${svc}* के लिए आपकी बुकिंग *${reqNum}* कन्फर्म हो गई है!`,
        noActiveBookings: (orgName) => `${orgName} के साथ आपकी कोई सक्रिय बुकिंग नहीं है।`,
        invalidChoice: 'कृपया सही विकल्प चुनें या सहायता के लिए "Support" लिखें।',
    },
};

class WhatsAppConversationEngine {
    t(lang) {
        return LOCALES[lang] || LOCALES.en;
    }

    isExpired(conversation) {
        if (!conversation?.expires_at) return false;
        return new Date(conversation.expires_at).getTime() < Date.now();
    }

    parseDateSlot(text) {
        const lower = String(text || '').trim().toLowerCase();
        const now = new Date();
        if (/\btoday\b|આજે|आज/i.test(lower)) {
            return now.toISOString().slice(0, 10);
        }
        if (/\btomorrow\b|કાલે|कल/i.test(lower)) {
            const d = new Date(now.getTime() + 86400000);
            return d.toISOString().slice(0, 10);
        }
        const isoMatch = lower.match(/\b(\d{4}-\d{2}-\d{2})\b/);
        if (isoMatch) return isoMatch[1];
        return null;
    }

    parseTimeSlot(text) {
        const lower = String(text || '').trim().toLowerCase();
        if (/\bmorning\b|સવાર|सुबह/i.test(lower)) return '09:00';
        if (/\bafternoon\b|બપોર|दोपहर/i.test(lower)) return '13:00';
        if (/\bevening\b|સાંજ|शाम/i.test(lower)) return '17:00';
        const hm = lower.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
        if (hm) return `${hm[1].padStart(2, '0')}:${hm[2]}`;
        return null;
    }

    async _saveState(conversationId, state, context, language = 'en', withExpiry = true) {
        const expiresAt = withExpiry ? new Date(Date.now() + SESSION_TTL_MS) : null;
        await query(
            `UPDATE whatsapp_conversations
             SET state = $1,
                 context = $2::jsonb,
                 language = $3,
                 expires_at = $4,
                 updated_at = NOW()
             WHERE id = $5`,
            [state, JSON.stringify(context || {}), language, expiresAt, conversationId]
        );
    }

    async _determineNextBookingStep({ account, conversation, ctx, availableServices, lang, businessTypeKey }) {
        const loc = this.t(lang);

        if (!ctx.serviceId) {
            const list = availableServices.slice(0, 8).map((s, idx) => `${idx + 1}. ${s.name} (₹${Number(s.basePrice || 0)})`).join('\n');
            await this._saveState(conversation.id, CONVERSATION_STATES.SERVICE_SELECTION, ctx, lang, true);
            return { state: CONVERSATION_STATES.SERVICE_SELECTION, reply: loc.askService(list || '1. General Service') };
        }

        // Dynamic business-specific fields collection
        const effectiveBizKey = businessTypeKey || ctx.businessTypeKey || null;
        if (effectiveBizKey) {
            ctx.businessTypeKey = effectiveBizKey;
            const requiredFields = getBookingFieldsForBusiness(effectiveBizKey);
            const collected = ctx.businessDetails || {};
            const missingField = requiredFields.find((f) => !collected[f.key]);
            if (missingField) {
                ctx.pendingField = missingField.key;
                await this._saveState(conversation.id, CONVERSATION_STATES.BOOKING_FLOW, ctx, lang, true);
                const promptText = missingField.prompt[lang] || missingField.prompt.en;
                return { state: CONVERSATION_STATES.BOOKING_FLOW, pendingField: missingField.key, reply: promptText };
            }
        }
        delete ctx.pendingField;

        if (!conversation.customer_id && !ctx.customerName) {
            await this._saveState(conversation.id, CONVERSATION_STATES.CUSTOMER_DETAILS, ctx, lang, true);
            return { state: CONVERSATION_STATES.CUSTOMER_DETAILS, reply: loc.askName };
        }

        if (!ctx.location) {
            await this._saveState(conversation.id, CONVERSATION_STATES.LOCATION_REQUIRED, ctx, lang, true);
            return { state: CONVERSATION_STATES.LOCATION_REQUIRED, reply: loc.askLocation };
        }

        if (!ctx.preferredDate) {
            await this._saveState(conversation.id, CONVERSATION_STATES.DATE_SELECTION, ctx, lang, true);
            return { state: CONVERSATION_STATES.DATE_SELECTION, reply: loc.askDate };
        }

        if (!ctx.preferredTime) {
            await this._saveState(conversation.id, CONVERSATION_STATES.TIME_SELECTION, ctx, lang, true);
            return { state: CONVERSATION_STATES.TIME_SELECTION, reply: loc.askTime };
        }

        // AVAILABILITY_CHECK: check active technicians and slot capacity
        const [techRes, slotRes] = await Promise.all([
            query(
                `SELECT COUNT(*)::int AS active_techs FROM users
                 WHERE organization_id = $1 AND role = 'TECHNICIAN' AND status = 'ACTIVE'`,
                [account.organization_id]
            ),
            query(
                `SELECT COUNT(*)::int AS booked_count FROM service_requests
                 WHERE organization_id = $1 AND preferred_date = $2 AND preferred_time_start = $3
                   AND status NOT IN ('CANCELLED', 'COMPLETED')`,
                [account.organization_id, ctx.preferredDate, ctx.preferredTime]
            ),
        ]);
        const activeTechs = techRes.rows[0]?.active_techs || 0;
        const bookedCount = slotRes.rows[0]?.booked_count || 0;
        ctx.availableTechCount = activeTechs;

        if (activeTechs === 0 || bookedCount >= activeTechs) {
            delete ctx.preferredTime;
            await this._saveState(conversation.id, CONVERSATION_STATES.TIME_SELECTION, ctx, lang, true);
            return {
                state: CONVERSATION_STATES.TIME_SELECTION,
                slotUnavailable: true,
                reply: `Sorry, no technician slot is available on ${ctx.preferredDate} at ${ctx.preferredTime}. ${loc.askTime}`,
            };
        }

        const matchedSvc = availableServices.find((s) => s.id === ctx.serviceId);
        const basePrice = matchedSvc?.basePrice != null ? Number(matchedSvc.basePrice) : null;
        ctx.estimatedPrice = basePrice;

        await this._saveState(conversation.id, CONVERSATION_STATES.CONFIRMATION_REQUIRED, ctx, lang, true);
        const priceLine = basePrice && basePrice > 0
            ? `\n• Estimated Base Price: ₹${basePrice.toFixed(2)}`
            : `\n• Pricing: Confirmed after inspection / quotation`;
        const detailsLines = ctx.businessDetails
            ? Object.entries(ctx.businessDetails).map(([k, v]) => `\n• ${k.replace(/_/g, ' ')}: ${v}`).join('')
            : '';

        return {
            state: CONVERSATION_STATES.CONFIRMATION_REQUIRED,
            reply: `${loc.confirmPrompt(ctx)}${detailsLines}${priceLine}`,
        };
    }

    async handleStatefulTurn({ account, conversation, text, availableServices, orgName, businessTypeKey, botConfig = {}, customerPhone, contactName, intentResult }) {
        const lang = intentResult?.language || conversation.language || aiIntentService.detectLanguage(text) || 'en';
        const loc = this.t(lang);
        let state = conversation.state || CONVERSATION_STATES.INITIAL;
        let ctx = { ...(conversation.context || {}) };
        let prefix = '';

        // Session expiry handling
        if (MID_FLOW_STATES.has(state) && this.isExpired(conversation)) {
            state = CONVERSATION_STATES.INITIAL;
            ctx = {};
            await this._saveState(conversation.id, CONVERSATION_STATES.INITIAL, {}, lang, false);
            prefix = `${loc.expired}\n\n`;
        }

        const clean = String(text || '').trim();

        // Handle ongoing multi-step states
        if (MID_FLOW_STATES.has(state)) {
            if (/^(cancel|stop|exit|quit|no)$/i.test(clean) && state !== CONVERSATION_STATES.CONFIRMATION_REQUIRED) {
                await this._saveState(conversation.id, CONVERSATION_STATES.INITIAL, {}, lang, false);
                return { state: CONVERSATION_STATES.INITIAL, reply: loc.cancelledFlow };
            }

            if (state === CONVERSATION_STATES.SERVICE_SELECTION) {
                const idx = parseInt(clean, 10);
                const chosen =
                    (!Number.isNaN(idx) && idx >= 1 && idx <= availableServices.length ? availableServices[idx - 1] : null) ||
                    aiIntentService._matchService(clean.toLowerCase(), availableServices);
                if (!chosen) {
                    const list = availableServices.slice(0, 8).map((s, i) => `${i + 1}. ${s.name}`).join('\n');
                    return { state, reply: `${loc.invalidChoice}\n\n${loc.askService(list)}` };
                }
                ctx.serviceId = chosen.id;
                ctx.serviceName = chosen.name;
                return this._determineNextBookingStep({ account, conversation, ctx, availableServices, lang, businessTypeKey });
            }

            if (state === CONVERSATION_STATES.BOOKING_FLOW && ctx.pendingField) {
                if (clean.length < 1) {
                    return this._determineNextBookingStep({ account, conversation, ctx, availableServices, lang, businessTypeKey });
                }
                ctx.businessDetails = { ...(ctx.businessDetails || {}), [ctx.pendingField]: clean.slice(0, 200) };
                delete ctx.pendingField;
                return this._determineNextBookingStep({ account, conversation, ctx, availableServices, lang, businessTypeKey });
            }

            if (state === CONVERSATION_STATES.CUSTOMER_DETAILS) {
                if (clean.length < 2) {
                    return { state, reply: loc.askName };
                }
                ctx.customerName = clean.slice(0, 100);
                return this._determineNextBookingStep({ account, conversation, ctx, availableServices, lang, businessTypeKey });
            }

            if (state === CONVERSATION_STATES.LOCATION_REQUIRED) {
                if (clean.length < 3) {
                    return { state, reply: loc.askLocation };
                }
                ctx.location = clean.slice(0, 300);
                return this._determineNextBookingStep({ account, conversation, ctx, availableServices, lang, businessTypeKey });
            }

            if (state === CONVERSATION_STATES.DATE_SELECTION) {
                const parsedDate = this.parseDateSlot(clean);
                if (!parsedDate) {
                    return { state, reply: loc.askDate };
                }
                ctx.preferredDate = parsedDate;
                return this._determineNextBookingStep({ account, conversation, ctx, availableServices, lang, businessTypeKey });
            }

            if (state === CONVERSATION_STATES.TIME_SELECTION) {
                const parsedTime = this.parseTimeSlot(clean);
                if (!parsedTime) {
                    return { state, reply: loc.askTime };
                }
                ctx.preferredTime = parsedTime;
                return this._determineNextBookingStep({ account, conversation, ctx, availableServices, lang, businessTypeKey });
            }

            if (state === CONVERSATION_STATES.CONFIRMATION_REQUIRED) {
                if (/^(no|cancel|નહીં|नहीं|રદ|रद्द)$/i.test(clean)) {
                    await this._saveState(conversation.id, CONVERSATION_STATES.INITIAL, {}, lang, false);
                    return { state: CONVERSATION_STATES.INITIAL, reply: loc.cancelledFlow };
                }
                if (!/^(yes|confirm|ok|y|હા|हाँ|जी)$/i.test(clean)) {
                    return { state, reply: loc.confirmPrompt(ctx) };
                }

                // Create customer if needed & create booking via existing OpsPilot serviceRequestService
                let customerId = conversation.customer_id;
                if (!customerId) {
                    const custRes = await query(
                        `INSERT INTO customers (organization_id, name, phone, address, customer_type, notes)
                         VALUES ($1, $2, $3, $4, 'residential', 'Created via WhatsApp Conversation Engine')
                         RETURNING id`,
                        [account.organization_id, ctx.customerName || contactName || `WhatsApp ${customerPhone.slice(-4)}`, customerPhone, ctx.location || null]
                    );
                    customerId = custRes.rows[0].id;
                    await query(`UPDATE whatsapp_conversations SET customer_id = $1 WHERE id = $2`, [customerId, conversation.id]);
                }

                const detailsSummary = ctx.businessDetails
                    ? Object.entries(ctx.businessDetails).map(([k, v]) => `${k}: ${v}`).join('; ')
                    : '';
                const created = await serviceRequestService.createRequest({
                    organizationId: account.organization_id,
                    userId: null,
                    data: {
                        customerId,
                        serviceId: ctx.serviceId,
                        title: `${ctx.serviceName} (WhatsApp)`,
                        description: `Location: ${ctx.location}${detailsSummary ? ` | Details: ${detailsSummary}` : ''}`,
                        priority: 'MEDIUM',
                        source: 'WHATSAPP',
                        allowPartial: true,
                        preferredDate: ctx.preferredDate || null,
                        preferredTimeStart: ctx.preferredTime || null,
                        customFieldsData: {
                            whatsappDetails: ctx.businessDetails || {},
                            serviceAddress: ctx.location,
                            contactPhone: customerPhone,
                            whatsappConversationId: conversation.id,
                        },
                        idempotencyKey: `wa:${conversation.id}:${ctx.serviceId}:${ctx.preferredDate || 'any'}:${ctx.preferredTime || 'any'}`,
                    },
                });

                const reqNumber = created.request_number;
                await this._saveState(
                    conversation.id,
                    CONVERSATION_STATES.BOOKING_COMPLETED,
                    { lastRequestId: created.id, lastRequestNumber: reqNumber },
                    lang,
                    false
                );
                return {
                    state: CONVERSATION_STATES.BOOKING_COMPLETED,
                    bookingId: created.id,
                    requestNumber: reqNumber,
                    reply: loc.bookingCreated(reqNumber, ctx.serviceName, orgName),
                };
            }
        }

        // Start multi-step booking if requested
        const intent = intentResult?.intent || 'UNKNOWN';
        if (intent === 'CREATE_BOOKING' || intent === 'BOOK_SERVICE') {
            const matched =
                (intentResult?.slots?.serviceId && availableServices.find((s) => s.id === intentResult.slots.serviceId)) ||
                aiIntentService._matchService(clean.toLowerCase(), availableServices);
            if (matched) {
                ctx.serviceId = matched.id;
                ctx.serviceName = matched.name;
            }
            const parsedDate = this.parseDateSlot(clean);
            const parsedTime = this.parseTimeSlot(clean);
            if (parsedDate) ctx.preferredDate = parsedDate;
            if (parsedTime) ctx.preferredTime = parsedTime;

            const stepRes = await this._determineNextBookingStep({ account, conversation, ctx, availableServices, lang, businessTypeKey });
            return { ...stepRes, reply: `${prefix}${stepRes.reply}` };
        }

        if (intent === 'SERVICE_INFORMATION') {
            const list = availableServices.slice(0, 10).map((s, i) => {
                const desc = s.description ? ` — ${s.description}` : '';
                return `${i + 1}. *${s.name}* (₹${Number(s.basePrice || 0)})${desc}`;
            }).join('\n');
            const hoursNote = botConfig?.businessHours?.start && botConfig?.businessHours?.end
                ? `\n\nHours: ${botConfig.businessHours.start} – ${botConfig.businessHours.end}`
                : '';
            const policyNote = botConfig?.bookingPolicy ? `\nPolicy: ${botConfig.bookingPolicy}` : '';
            return { state: CONVERSATION_STATES.INITIAL, reply: `${prefix}${orgName} Services:\n${list || 'Contact support for details.'}${hoursNote}${policyNote}` };
        }

        if (intent === 'RESCHEDULE_BOOKING') {
            if (!conversation.customer_id) {
                return { state: CONVERSATION_STATES.INITIAL, reply: `${prefix}${loc.noActiveBookings(orgName)}` };
            }
            const activeReqs = await query(
                `SELECT id, request_number, title, preferred_date, preferred_time_start
                 FROM service_requests
                 WHERE organization_id = $1 AND customer_id = $2 AND status NOT IN ('COMPLETED', 'CANCELLED')
                 ORDER BY created_at DESC LIMIT 5`,
                [account.organization_id, conversation.customer_id]
            );
            if (activeReqs.rows.length === 0) {
                return { state: CONVERSATION_STATES.INITIAL, reply: `${prefix}${loc.noActiveBookings(orgName)}` };
            }
            const newDate = this.parseDateSlot(clean);
            const newTime = this.parseTimeSlot(clean);
            if (newDate || newTime) {
                const target = activeReqs.rows[0];
                await query(
                    `UPDATE service_requests
                     SET preferred_date = COALESCE($1, preferred_date),
                         preferred_time_start = COALESCE($2, preferred_time_start),
                         updated_at = NOW()
                     WHERE id = $3 AND organization_id = $4`,
                    [newDate, newTime, target.id, account.organization_id]
                );
                return {
                    state: CONVERSATION_STATES.INITIAL,
                    reply: `${prefix}✅ Booking *${target.request_number}* rescheduled${newDate ? ` to ${newDate}` : ''}${newTime ? ` at ${newTime}` : ''}.`,
                };
            }
            const lines = activeReqs.rows.map((r, i) => `${i + 1}. *${r.request_number}* — ${r.title}`).join('\n');
            return {
                state: CONVERSATION_STATES.INITIAL,
                reply: `${prefix}Your active bookings:\n${lines}\n\nReply with "Reschedule tomorrow at 10:00" to update.`,
            };
        }

        if (intent === 'CANCEL_BOOKING') {
            if (!conversation.customer_id) {
                return { state: CONVERSATION_STATES.INITIAL, reply: `${prefix}${loc.noActiveBookings(orgName)}` };
            }
            const activeReqs = await query(
                `SELECT id, request_number, title
                 FROM service_requests
                 WHERE organization_id = $1 AND customer_id = $2 AND status IN ('NEW', 'PENDING', 'ASSIGNED')
                 ORDER BY created_at DESC LIMIT 5`,
                [account.organization_id, conversation.customer_id]
            );
            if (activeReqs.rows.length === 0) {
                return { state: CONVERSATION_STATES.INITIAL, reply: `${prefix}${loc.noActiveBookings(orgName)}` };
            }
            const target = activeReqs.rows[0];
            await query(
                `UPDATE service_requests SET status = 'CANCELLED', updated_at = NOW()
                 WHERE id = $1 AND organization_id = $2`,
                [target.id, account.organization_id]
            );
            return {
                state: CONVERSATION_STATES.RESOLVED,
                reply: `${prefix}Booking *${target.request_number}* (${target.title}) has been cancelled.`,
            };
        }

        if (intent === 'TECHNICIAN_TRACKING') {
            if (!conversation.customer_id) {
                return { state: CONVERSATION_STATES.INITIAL, reply: `${prefix}${loc.noActiveBookings(orgName)}` };
            }
            const jobRes = await query(
                `SELECT id, job_number, status
                 FROM jobs
                 WHERE organization_id = $1 AND customer_id = $2 AND status NOT IN ('CANCELLED')
                 ORDER BY created_at DESC LIMIT 3`,
                [account.organization_id, conversation.customer_id]
            );
            if (jobRes.rows.length === 0) {
                return { state: CONVERSATION_STATES.INITIAL, reply: `${prefix}No technician dispatch found for your account right now.` };
            }

            const customerPortalService = require('./customerPortalService');
            const summaries = [];
            for (const job of jobRes.rows) {
                const tracking = await customerPortalService.getJobTracking({
                    organizationId: account.organization_id,
                    customerId: conversation.customer_id,
                    jobId: job.id,
                });
                const techLine = tracking.technician?.name ? ` | Tech: ${tracking.technician.name}` : '';
                if (tracking.trackingAvailable && tracking.technicianLocation) {
                    if (tracking.technicianLocation.isStale) {
                        summaries.push(`🔧 *${tracking.jobNumber}* (${tracking.status})${techLine} — Technician is en route; live GPS signal is currently delayed.`);
                    } else {
                        const etaPart = tracking.etaMinutes != null ? ` · ETA ~${tracking.etaMinutes} mins` : '';
                        const mapLink = `https://maps.google.com/?q=${tracking.technicianLocation.latitude},${tracking.technicianLocation.longitude}`;
                        summaries.push(`🔧 *${tracking.jobNumber}* (${tracking.status})${techLine}${etaPart}\n📍 Live Location: ${mapLink}`);
                    }
                } else {
                    summaries.push(`🔧 *${tracking.jobNumber}* (${tracking.status})${techLine} — ${tracking.message || 'Location update unavailable.'}`);
                }
            }

            return {
                state: CONVERSATION_STATES.INITIAL,
                reply: `${prefix}${summaries.join('\n\n')}`,
            };
        }

        // UNKNOWN or GREETING fallback menu in detected language
        return {
            state: CONVERSATION_STATES.INITIAL,
            reply: `${prefix}${loc.menu(orgName)}`,
        };
    }
}

module.exports = new WhatsAppConversationEngine();
module.exports.CONVERSATION_STATES = CONVERSATION_STATES;
