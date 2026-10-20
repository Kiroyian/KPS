const express = require("express");
const bcrypt = require("bcryptjs");

function createAuthRoutes(db) {
    const router = express.Router();

    // Admin login
    router.post("/login", async (req, res) => {
        try {
            const { username, password } = req.body;

            if (!username || !password) {
                return res.status(400).json({
                    success: false,
                    message: "Username and password are required"
                });
            }

            const user = await db.collection("users").findOne({
                username: username.trim()
            });

            if (!user) {
                return res.status(401).json({
                    success: false,
                    message: "Invalid username or password"
                });
            }

            if (user.status !== "active") {
                return res.status(403).json({
                    success: false,
                    message: "This account is inactive"
                });
            }

            const passwordMatches = await bcrypt.compare(
                password,
                user.passwordHash
            );

            if (!passwordMatches) {
                return res.status(401).json({
                    success: false,
                    message: "Invalid username or password"
                });
            }

            req.session.user = {
                id: user._id.toString(),
                username: user.username,
                role: user.role
            };

            res.json({
                success: true,
                message: "Login successful",
                user: req.session.user
            });

        } catch (error) {
            console.error("Login error:", error);

            res.status(500).json({
                success: false,
                message: "Server error during login"
            });
        }
    });

    // Check current authentication status
    router.get("/me", (req, res) => {
        if (!req.session.user) {
            return res.status(401).json({
                authenticated: false
            });
        }

        res.json({
            authenticated: true,
            user: req.session.user
        });
    });

    // Logout
    router.post("/logout", (req, res) => {
        req.session.destroy(error => {
            if (error) {
                console.error("Logout error:", error);

                return res.status(500).json({
                    success: false,
                    message: "Logout failed"
                });
            }

            res.json({
                success: true,
                message: "Logout successful"
            });
        });
    });

    return router;
}

module.exports = createAuthRoutes;