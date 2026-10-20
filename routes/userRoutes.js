const express = require("express");
const bcrypt = require("bcryptjs");

function createUserRoutes(db) {
    const router = express.Router();

    // Only authenticated Super Admins can manage users
    function requireSuperAdmin(req, res, next) {
        if (!req.session.user) {
            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });
        }

        if (req.session.user.role !== "super_admin") {
            return res.status(403).json({
                success: false,
                message: "Super Admin access required"
            });
        }

        next();
    }

    // GET all admin users
    router.get("/", requireSuperAdmin, async (req, res) => {
        try {
            const users = await db.collection("users")
                .find({})
                .project({
                    passwordHash: 0
                })
                .sort({ createdAt: -1 })
                .toArray();

            res.json({
                success: true,
                users
            });

        } catch (error) {
            console.error("Error fetching users:", error);

            res.status(500).json({
                success: false,
                message: "Failed to fetch users"
            });
        }
    });

    // CREATE a new admin user
    router.post("/", requireSuperAdmin, async (req, res) => {
        try {
            const {
                username,
                password,
                role = "admin",
                status = "active"
            } = req.body;

            if (!username || !password) {
                return res.status(400).json({
                    success: false,
                    message: "Username and password are required"
                });
            }

            const cleanUsername = username.trim();

            if (cleanUsername.length < 3) {
                return res.status(400).json({
                    success: false,
                    message: "Username must be at least 3 characters"
                });
            }

            if (password.length < 6) {
                return res.status(400).json({
                    success: false,
                    message: "Password must be at least 6 characters"
                });
            }

            const allowedRoles = ["admin", "staff"];

            if (!allowedRoles.includes(role)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid role"
                });
            }

            if (!["active", "inactive"].includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid account status"
                });
            }

            const existingUser = await db.collection("users").findOne({
                username: cleanUsername
            });

            if (existingUser) {
                return res.status(409).json({
                    success: false,
                    message: "Username already exists"
                });
            }

            const passwordHash = await bcrypt.hash(password, 12);

            const newUser = {
                username: cleanUsername,
                passwordHash,
                role,
                status,
                createdAt: new Date(),
                createdBy: req.session.user.username
            };

            const result = await db.collection("users").insertOne(newUser);

            res.status(201).json({
                success: true,
                message: "Admin user created successfully",
                user: {
                    id: result.insertedId.toString(),
                    username: cleanUsername,
                    role,
                    status
                }
            });

        } catch (error) {
            console.error("Error creating user:", error);

            res.status(500).json({
                success: false,
                message: "Failed to create user"
            });
        }
    });

    // UPDATE an admin user's details
    router.patch("/:id", requireSuperAdmin, async (req, res) => {
        try {
            const { ObjectId } = require("mongodb");

            const { id } = req.params;
            const {
                username,
                role,
                status,
                password
            } = req.body;

            if (!ObjectId.isValid(id)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid user ID"
                });
            }

            const userId = new ObjectId(id);

            const existingUser = await db.collection("users").findOne({
                _id: userId
            });

            if (!existingUser) {
                return res.status(404).json({
                    success: false,
                    message: "User not found"
                });
            }

            const updateData = {};

            // Update username
            if (username !== undefined) {
                const cleanUsername = username.trim();

                if (cleanUsername.length < 3) {
                    return res.status(400).json({
                        success: false,
                        message: "Username must be at least 3 characters"
                    });
                }

                const duplicateUser = await db.collection("users").findOne({
                    username: cleanUsername,
                    _id: { $ne: userId }
                });

                if (duplicateUser) {
                    return res.status(409).json({
                        success: false,
                        message: "Username already exists"
                    });
                }

                updateData.username = cleanUsername;
            }

            // Update role
            if (role !== undefined) {
                if (!["admin", "staff"].includes(role)) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid role"
                    });
                }

                updateData.role = role;
            }

            // Update status
            if (status !== undefined) {
                if (!["active", "inactive"].includes(status)) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid account status"
                    });
                }

                updateData.status = status;
            }

            // Change password
            if (password !== undefined && password !== "") {
                if (password.length < 6) {
                    return res.status(400).json({
                        success: false,
                        message: "Password must be at least 6 characters"
                    });
                }

                updateData.passwordHash = await bcrypt.hash(password, 12);
            }

            updateData.updatedAt = new Date();
            updateData.updatedBy = req.session.user.username;

            await db.collection("users").updateOne(
                { _id: userId },
                { $set: updateData }
            );

            res.json({
                success: true,
                message: "User updated successfully"
            });

        } catch (error) {
            console.error("Error updating user:", error);

            res.status(500).json({
                success: false,
                message: "Failed to update user"
            });
        }
    });

    // DELETE an admin user
    router.delete("/:id", requireSuperAdmin, async (req, res) => {
        try {
            const { ObjectId } = require("mongodb");

            const { id } = req.params;

            if (!ObjectId.isValid(id)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid user ID"
                });
            }

            const userId = new ObjectId(id);

            // Prevent Super Admin from deleting their own account
            if (req.session.user.id === id) {
                return res.status(400).json({
                    success: false,
                    message: "You cannot delete your own account"
                });
            }

            const existingUser = await db.collection("users").findOne({
                _id: userId
            });

            if (!existingUser) {
                return res.status(404).json({
                    success: false,
                    message: "User not found"
                });
            }

            await db.collection("users").deleteOne({
                _id: userId
            });

            res.json({
                success: true,
                message: "User deleted successfully"
            });

        } catch (error) {
            console.error("Error deleting user:", error);

            res.status(500).json({
                success: false,
                message: "Failed to delete user"
            });
        }
    });

    return router;
}

module.exports = createUserRoutes;