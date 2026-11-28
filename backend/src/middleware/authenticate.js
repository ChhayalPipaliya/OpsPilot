const { verifyAccessToken } = require('../utils/token');
const { AuthenticationError } = require('../utils/errors');
const { resolveAuthContext } = require('../utils/authContext');

const authenticate = async (req, res, next) => {
    try {
        let token = null;
        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
            token = req.headers.authorization.split(' ')[1];
        } else if (req.cookies && req.cookies.opspilot_access_token) {
            token = req.cookies.opspilot_access_token;
        }

        if (!token) {
            throw new AuthenticationError('Authentication required. No token provided.');
        }

        const decoded = verifyAccessToken(token);
        if (!decoded || !decoded.id) {
            throw new AuthenticationError('Invalid or expired authentication token.');
        }
        if (decoded.aud === 'whatsapp_portal_link' || decoded.tokenPurpose === 'WHATSAPP_PORTAL_LINK') {
            throw new AuthenticationError('Portal link tokens cannot be used for user authentication.');
        }

        req.user = await resolveAuthContext(decoded);
        next();
    } catch (error) {
        next(error);
    }
};

module.exports = authenticate;