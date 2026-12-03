const jwt = require('jsonwebtoken');

function isAdminRole(role) {
    return role === 'guide' || role === 'admin';
}

function authRequired(req, res, next) {
    const authorization = req.get('Authorization') || '';
    const [scheme, token] = authorization.split(' ');
    if (scheme !== 'Bearer' || !token) {
        return res.status(401).json({ error: 'Please log in to continue.' });
    }

    try {
        const secret = process.env.JWT_SECRET || 'development-only-change-this-secret';
        const payload = jwt.verify(token, secret);
        if (typeof payload.sub !== 'string' || !['student', 'guide', 'admin'].includes(payload.role)) {
            return res.status(401).json({ error: 'Invalid or expired session.' });
        }
        req.user = { id: payload.sub, role: payload.role };
        return next();
    } catch (error) {
        return res.status(401).json({ error: 'Invalid or expired session.' });
    }
}

function adminRequired(req, res, next) {
    if (!isAdminRole(req.user.role)) {
        return res.status(403).json({ error: 'Admin access required.' });
    }
    return next();
}

function optionalAuth(req, res, next) {
    const authorization = req.get('Authorization');
    if (!authorization) return next();
    return authRequired(req, res, next);
}

module.exports = { authRequired, adminRequired, optionalAuth, isAdminRole };
