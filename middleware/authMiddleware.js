// Check whether an administrator is logged in
function requireAdminAuth(req, res, next) {

    if (!req.session || !req.session.user) {
        return res.status(401).json({
            success: false,
            message: "Authentication required. Please log in."
        });
    }

    next();
}


// Check whether an administrator has an allowed role
function requireRole(...allowedRoles) {

    return (req, res, next) => {

        if (!req.session || !req.session.user) {
            return res.status(401).json({
                success: false,
                message: "Authentication required. Please log in."
            });
        }

        if (!allowedRoles.includes(req.session.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied. You do not have permission."
            });
        }

        next();
    };
}


module.exports = {
    requireAdminAuth,
    requireRole
};