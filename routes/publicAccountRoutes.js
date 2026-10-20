const express = require("express");
const bcrypt = require("bcryptjs");

function createPublicAccountRoutes(db) {
    const router = express.Router();

    router.post("/register", async (req, res) => {
        try {
            const { firstName, lastName, email, password } = req.body || {};
            const cleanFirstName = typeof firstName === "string" ? firstName.trim() : "";
            const cleanLastName = typeof lastName === "string" ? lastName.trim() : "";
            const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

            if (!cleanFirstName || !cleanLastName || !cleanEmail || !password) {
                return res.status(400).json({
                    success: false,
                    message: "First name, last name, email, and password are required"
                });
            }

            if (cleanFirstName.length > 60 || cleanLastName.length > 60) {
                return res.status(400).json({
                    success: false,
                    message: "Names must be 60 characters or fewer"
                });
            }

            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
                return res.status(400).json({
                    success: false,
                    message: "Enter a valid email address"
                });
            }

            if (typeof password !== "string" || password.length < 8) {
                return res.status(400).json({
                    success: false,
                    message: "Password must be at least 8 characters"
                });
            }

            const passwordHash = await bcrypt.hash(password, 12);
            const user = {
                name: `${cleanFirstName} ${cleanLastName}`,
                email: cleanEmail
            };
            const result = await db.collection("publicAccounts").insertOne({
                ...user,
                passwordHash,
                createdAt: new Date()
            });

            req.session.publicUser = {
                id: result.insertedId.toString(),
                ...user
            };

            res.status(201).json({
                success: true,
                message: "Account created successfully",
                user: req.session.publicUser
            });
        } catch (error) {
            if (error.code === 11000) {
                return res.status(409).json({
                    success: false,
                    message: "An account with this email already exists"
                });
            }

            console.error("Public account registration error:", error);
            res.status(500).json({
                success: false,
                message: "Failed to create account"
            });
        }
    });

    router.post("/login", async (req, res) => {
        try {
            const { email, password } = req.body || {};
            const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

            if (!cleanEmail || typeof password !== "string" || !password) {
                return res.status(400).json({
                    success: false,
                    message: "Email and password are required"
                });
            }

            const account = await db.collection("publicAccounts").findOne({
                email: cleanEmail
            });

            if (!account || !(await bcrypt.compare(password, account.passwordHash))) {
                return res.status(401).json({
                    success: false,
                    message: "Invalid email or password"
                });
            }

            req.session.publicUser = {
                id: account._id.toString(),
                name: account.name,
                email: account.email
            };

            res.json({
                success: true,
                message: "Login successful",
                user: req.session.publicUser
            });
        } catch (error) {
            console.error("Public account login error:", error);
            res.status(500).json({
                success: false,
                message: "Unable to sign in"
            });
        }
    });

    router.get("/me", (req, res) => {
        if (!req.session.publicUser) {
            return res.status(401).json({
                authenticated: false
            });
        }

        res.json({
            authenticated: true,
            user: req.session.publicUser
        });
    });

    router.post("/logout", (req, res) => {
        delete req.session.publicUser;
        req.session.save(error => {
            if (error) {
                console.error("Public account logout error:", error);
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

module.exports = createPublicAccountRoutes;
