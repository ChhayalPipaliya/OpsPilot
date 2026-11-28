const env = require('../config/env');
const logger = require('../utils/logger');

const DEFAULT_TIMEOUT_MS = 10000;
const PERMANENT_META_ERROR_CODES = new Set([100, 190, 131026, 131030, 131047, 131051, 132000]);

class WhatsAppCloudClient {
    constructor() {
        this.graphVersion = env.WHATSAPP?.GRAPH_API_VERSION || 'v21.0';
        this.baseUrl = `https://graph.facebook.com/${this.graphVersion}`;
    }

    isPermanentError(err) {
        if (!err) return false;
        const code = Number(err.code);
        if (PERMANENT_META_ERROR_CODES.has(code)) return true;
        const status = Number(err.status);
        return status >= 400 && status < 500 && status !== 429;
    }

    normalizePhone(phone) {
        if (!phone || typeof phone !== 'string') return '';
        return phone.replace(/[^\d]/g, '');
    }

    async _fetchWithTimeout(url, options = {}) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
        try {
            return await fetch(url, {
                ...options,
                signal: controller.signal,
            });
        } catch (err) {
            if (err && err.name === 'AbortError') {
                const timeoutErr = new Error('Meta Graph API request timed out.');
                timeoutErr.statusCode = 504;
                timeoutErr.status = 504;
                timeoutErr.code = 'META_API_TIMEOUT';
                throw timeoutErr;
            }
            const netErr = new Error('Meta Graph API network request failed.');
            netErr.statusCode = 502;
            netErr.status = 502;
            netErr.code = 'META_API_NETWORK_ERROR';
            throw netErr;
        } finally {
            clearTimeout(timer);
        }
    }

    async _request(path, { method = 'POST', accessToken, body } = {}) {
        if (!accessToken) {
            throw new Error('WhatsApp access token is required.');
        }

        const response = await this._fetchWithTimeout(`${this.baseUrl}${path}`, {
            method,
            headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
            },
            body: body ? JSON.stringify(body) : undefined,
        });

        let data;
        try {
            data = await response.json();
        } catch {
            const parseErr = new Error(`Meta Graph API returned malformed JSON (${response.status})`);
            parseErr.code = 'META_MALFORMED_JSON';
            parseErr.status = response.status >= 400 ? response.status : 502;
            throw parseErr;
        }

        if (!response.ok) {
            const apiErr = data?.error || {};
            const err = new Error(apiErr.message || `Meta Graph API error (${response.status})`);
            err.code = apiErr.code || `HTTP_${response.status}`;
            err.status = response.status;
            throw err;
        }
        return data;
    }

    async sendTextMessage({ phoneNumberId, accessToken, to, body, previewUrl = false }) {
        const recipient = this.normalizePhone(to);
        if (!phoneNumberId || !recipient || !body) {
            throw new Error('phoneNumberId, recipient phone, and message body are required.');
        }

        const data = await this._request(`/${encodeURIComponent(phoneNumberId)}/messages`, {
            method: 'POST',
            accessToken,
            body: {
                messaging_product: 'whatsapp',
                recipient_type: 'individual',
                to: recipient,
                type: 'text',
                text: {
                    preview_url: !!previewUrl,
                    body: String(body).slice(0, 4096),
                },
            },
        });

        return {
            messageId: data?.messages?.[0]?.id || null,
            waId: data?.contacts?.[0]?.wa_id || recipient,
            raw: data,
        };
    }

    async sendTemplateMessage({ phoneNumberId, accessToken, to, templateName, languageCode = 'en', components = [] }) {
        const recipient = this.normalizePhone(to);
        if (!phoneNumberId || !recipient || !templateName) {
            throw new Error('phoneNumberId, recipient phone, and templateName are required.');
        }

        const data = await this._request(`/${encodeURIComponent(phoneNumberId)}/messages`, {
            method: 'POST',
            accessToken,
            body: {
                messaging_product: 'whatsapp',
                to: recipient,
                type: 'template',
                template: {
                    name: templateName,
                    language: { code: languageCode },
                    ...(components.length > 0 ? { components } : {}),
                },
            },
        });

        return {
            messageId: data?.messages?.[0]?.id || null,
            waId: data?.contacts?.[0]?.wa_id || recipient,
            raw: data,
        };
    }

    async sendInteractiveButtons({ phoneNumberId, accessToken, to, body, bodyText, buttons = [], headerText, footerText }) {
        const messageBody = body || bodyText;
        const recipient = this.normalizePhone(to);
        if (!phoneNumberId || !recipient || !messageBody || !Array.isArray(buttons) || buttons.length === 0) {
            throw new Error('phoneNumberId, recipient phone, body, and at least one button are required.');
        }

        const interactive = {
            type: 'button',
            body: { text: String(messageBody).slice(0, 1024) },
            action: {
                buttons: buttons.slice(0, 3).map((b) => ({
                    type: 'reply',
                    reply: {
                        id: String(b.id).slice(0, 256),
                        title: String(b.title).slice(0, 20),
                    },
                })),
            },
        };
        if (headerText) interactive.header = { type: 'text', text: String(headerText).slice(0, 60) };
        if (footerText) interactive.footer = { type: 'text', text: String(footerText).slice(0, 60) };

        const data = await this._request(`/${encodeURIComponent(phoneNumberId)}/messages`, {
            method: 'POST',
            accessToken,
            body: {
                messaging_product: 'whatsapp',
                recipient_type: 'individual',
                to: recipient,
                type: 'interactive',
                interactive,
            },
        });

        return {
            messageId: data?.messages?.[0]?.id || null,
            waId: data?.contacts?.[0]?.wa_id || recipient,
            raw: data,
        };
    }

    async sendInteractiveList({ phoneNumberId, accessToken, to, body, buttonText = 'View Options', sections = [], headerText, footerText }) {
        const recipient = this.normalizePhone(to);
        if (!phoneNumberId || !recipient || !body || !Array.isArray(sections) || sections.length === 0) {
            throw new Error('phoneNumberId, recipient phone, body, and sections are required.');
        }

        const interactive = {
            type: 'list',
            body: { text: String(body).slice(0, 1024) },
            action: {
                button: String(buttonText).slice(0, 20),
                sections: sections.slice(0, 10).map((sec) => ({
                    title: String(sec.title || 'Options').slice(0, 24),
                    rows: (sec.rows || []).slice(0, 10).map((r) => ({
                        id: String(r.id).slice(0, 200),
                        title: String(r.title).slice(0, 24),
                        ...(r.description ? { description: String(r.description).slice(0, 72) } : {}),
                    })),
                })),
            },
        };
        if (headerText) interactive.header = { type: 'text', text: String(headerText).slice(0, 60) };
        if (footerText) interactive.footer = { type: 'text', text: String(footerText).slice(0, 60) };

        const data = await this._request(`/${encodeURIComponent(phoneNumberId)}/messages`, {
            method: 'POST',
            accessToken,
            body: {
                messaging_product: 'whatsapp',
                recipient_type: 'individual',
                to: recipient,
                type: 'interactive',
                interactive,
            },
        });

        return {
            messageId: data?.messages?.[0]?.id || null,
            waId: data?.contacts?.[0]?.wa_id || recipient,
            raw: data,
        };
    }

    async sendDocumentMessage({ phoneNumberId, accessToken, to, documentUrl, filename, caption }) {
        const recipient = this.normalizePhone(to);
        if (!phoneNumberId || !recipient || !documentUrl) {
            throw new Error('phoneNumberId, recipient phone, and documentUrl are required.');
        }

        const data = await this._request(`/${encodeURIComponent(phoneNumberId)}/messages`, {
            method: 'POST',
            accessToken,
            body: {
                messaging_product: 'whatsapp',
                recipient_type: 'individual',
                to: recipient,
                type: 'document',
                document: {
                    link: documentUrl,
                    ...(filename ? { filename: String(filename).slice(0, 240) } : {}),
                    ...(caption ? { caption: String(caption).slice(0, 1024) } : {}),
                },
            },
        });

        return {
            messageId: data?.messages?.[0]?.id || null,
            waId: data?.contacts?.[0]?.wa_id || recipient,
            raw: data,
        };
    }

    async markMessageAsRead({ phoneNumberId, accessToken, messageId }) {
        if (!phoneNumberId || !accessToken || !messageId) return null;
        try {
            return await this._request(`/${encodeURIComponent(phoneNumberId)}/messages`, {
                method: 'POST',
                accessToken,
                body: {
                    messaging_product: 'whatsapp',
                    status: 'read',
                    message_id: messageId,
                },
            });
        } catch (err) {
            logger.warn('[WhatsAppCloudClient] Failed to mark message as read:', err.message);
            return null;
        }
    }

    async exchangeEmbeddedSignupCode({ code, redirectUri }) {
        const appId = env.WHATSAPP?.META_APP_ID;
        const appSecret = env.WHATSAPP?.META_APP_SECRET;
        if (!appId || !appSecret) {
            throw new Error('META_APP_ID and META_APP_SECRET must be configured for Embedded Signup.');
        }

        const params = new URLSearchParams({
            client_id: appId,
            client_secret: appSecret,
            code,
            ...(redirectUri ? { redirect_uri: redirectUri } : {}),
        });

        const response = await this._fetchWithTimeout(`${this.baseUrl}/oauth/access_token?${params.toString()}`, {
            method: 'GET',
        });

        let data;
        try {
            data = await response.json();
        } catch {
            const err = new Error('Meta OAuth token exchange returned malformed JSON.');
            err.status = response.status >= 400 ? response.status : 502;
            err.code = 'META_MALFORMED_JSON';
            throw err;
        }

        if (!response.ok || !data?.access_token) {
            const err = new Error(data?.error?.message || 'Failed to exchange Meta Embedded Signup code.');
            err.status = response.status >= 400 ? response.status : 502;
            throw err;
        }
        return data;
    }

    async subscribeWabaToApp({ wabaId, accessToken }) {
        if (!wabaId || !accessToken) return null;
        try {
            return await this._request(`/${encodeURIComponent(wabaId)}/subscribed_apps`, {
                method: 'POST',
                accessToken,
            });
        } catch (err) {
            logger.warn(`[WhatsAppCloudClient] Failed to subscribe WABA ${wabaId} to app webhooks:`, err.message);
            return null;
        }
    }

    async verifyWabaOwnership({ accessToken, wabaId, phoneNumberId }) {
        const appId = env.WHATSAPP?.META_APP_ID;
        const appSecret = env.WHATSAPP?.META_APP_SECRET;
        if (!appId || !appSecret) {
            const err = new Error('META_APP_ID and META_APP_SECRET are required to verify Meta access token.');
            err.statusCode = 400;
            throw err;
        }

        const appAccessToken = `${appId}|${appSecret}`;
        const debugParams = new URLSearchParams({
            input_token: accessToken,
            access_token: appAccessToken,
        });
        const debugRes = await this._fetchWithTimeout(`${this.baseUrl}/debug_token?${debugParams.toString()}`, {
            method: 'GET',
        });

        let debugJson;
        try {
            debugJson = await debugRes.json();
        } catch {
            const err = new Error('Meta debug_token returned malformed JSON.');
            err.statusCode = debugRes.status >= 400 ? debugRes.status : 502;
            err.code = 'META_MALFORMED_JSON';
            throw err;
        }

        if (!debugRes.ok) {
            const err = new Error(debugJson?.error?.message || `Meta debug_token request failed (${debugRes.status}).`);
            err.statusCode = debugRes.status >= 500 ? 502 : 401;
            throw err;
        }

        const tokenInfo = debugJson?.data;
        if (!tokenInfo || typeof tokenInfo !== 'object' || tokenInfo.is_valid !== true) {
            const err = new Error('Meta access token is invalid or revoked.');
            err.statusCode = 401;
            throw err;
        }

        if (tokenInfo.expires_at && Number(tokenInfo.expires_at) > 0 && Number(tokenInfo.expires_at) * 1000 <= Date.now()) {
            const err = new Error('Meta access token has expired.');
            err.statusCode = 401;
            throw err;
        }

        const scopes = Array.isArray(tokenInfo.scopes) ? tokenInfo.scopes : [];
        const hasWaPermission = scopes.includes('whatsapp_business_messaging') || scopes.includes('whatsapp_business_management');
        if (!hasWaPermission) {
            const err = new Error('Meta access token is missing required WhatsApp Business permissions.');
            err.statusCode = 403;
            throw err;
        }

        const granular = Array.isArray(tokenInfo.granular_scopes) ? tokenInfo.granular_scopes : [];
        const waGranular = granular.filter(
            (g) =>
                g &&
                (g.scope === 'whatsapp_business_messaging' || g.scope === 'whatsapp_business_management') &&
                Array.isArray(g.target_ids) &&
                g.target_ids.length > 0
        );
        if (waGranular.length === 0) {
            const err = new Error('Meta access token is missing explicit WABA ownership proof in granular_scopes.');
            err.statusCode = 403;
            throw err;
        }

        const allowedWabas = new Set(waGranular.flatMap((g) => g.target_ids.map(String)));
        if (!allowedWabas.has(String(wabaId))) {
            const err = new Error('Meta access token is not authorized for the supplied WABA ID.');
            err.statusCode = 403;
            throw err;
        }

        const phoneData = await this._request(`/${encodeURIComponent(wabaId)}/phone_numbers`, {
            method: 'GET',
            accessToken,
        });
        if (!phoneData || !Array.isArray(phoneData.data)) {
            const err = new Error('Meta phone_numbers response is malformed.');
            err.statusCode = 502;
            throw err;
        }
        const matchedPhone = phoneData.data.find((p) => p && String(p.id) === String(phoneNumberId));
        if (!matchedPhone) {
            const err = new Error('Supplied Phone Number ID does not belong to the verified WABA.');
            err.statusCode = 403;
            throw err;
        }

        return {
            verified: true,
            wabaId: String(wabaId),
            phoneNumberId: String(phoneNumberId),
            displayPhoneNumber: matchedPhone.display_phone_number || null,
            verifiedName: matchedPhone.verified_name || null,
        };
    }
}

module.exports = new WhatsAppCloudClient();
