const assert = require("assert");
const express = require("express");
const session = require("express-session");
const createPublicAccountRoutes = require("../routes/publicAccountRoutes");

async function testPublicAccountAuth() {
    const accounts = new Map();
    let nextId = 1;
    const collection = {
        insertOne: async account => {
            if (accounts.has(account.email)) {
                const error = new Error("Duplicate email");
                error.code = 11000;
                throw error;
            }
            const insertedId = String(nextId++);
            accounts.set(account.email, { ...account, _id: insertedId });
            return { insertedId };
        },
        findOne: async query => accounts.get(query.email) || null
    };
    const app = express();
    app.use(express.json());
    app.use(session({
        secret: "public-account-test",
        resave: false,
        saveUninitialized: false
    }));
    app.get("/test/admin-session", (req, res) => {
        req.session.user = { id: "admin-id", role: "super_admin" };
        res.json({ success: true });
    });
    app.get("/test/admin-me", (req, res) => {
        res.json({ user: req.session.user || null });
    });
    app.use("/api/account", createPublicAccountRoutes({
        collection: () => collection
    }));

    const server = app.listen(0, "127.0.0.1");
    await new Promise(resolve => server.once("listening", resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    let cookie = "";

    async function request(path, options = {}) {
        const headers = { ...(options.headers || {}) };
        if (cookie) {
            headers.Cookie = cookie;
        }
        const response = await fetch(`${baseUrl}${path}`, { ...options, headers });
        const setCookie = response.headers.get("set-cookie");
        if (setCookie) {
            cookie = setCookie.split(";")[0];
        }
        return response;
    }

    try {
        await request("/test/admin-session");

        const registration = await request("/api/account/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                firstName: "Amina",
                lastName: "Otieno",
                email: "AMINA@example.com",
                password: "safe-pass-123"
            })
        });
        assert.equal(registration.status, 201);
        const registered = await registration.json();
        assert.equal(registered.user.name, "Amina Otieno");
        assert.equal(registered.user.email, "amina@example.com");
        assert.equal("passwordHash" in registered.user, false);

        const currentUser = await request("/api/account/me");
        assert.equal((await currentUser.json()).user.id, registered.user.id);

        const duplicate = await request("/api/account/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                firstName: "Another",
                lastName: "User",
                email: "amina@example.com",
                password: "safe-pass-123"
            })
        });
        assert.equal(duplicate.status, 409);

        const invalidPassword = await request("/api/account/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: "amina@example.com", password: "wrong-pass" })
        });
        assert.equal(invalidPassword.status, 401);

        const logout = await request("/api/account/logout", { method: "POST" });
        assert.equal(logout.status, 200);
        const signedOut = await request("/api/account/me");
        assert.equal(signedOut.status, 401);

        const adminSession = await request("/test/admin-me");
        assert.equal((await adminSession.json()).user.role, "super_admin");

        const login = await request("/api/account/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: "amina@example.com", password: "safe-pass-123" })
        });
        assert.equal(login.status, 200);
        assert.equal((await login.json()).user.name, "Amina Otieno");
    } finally {
        await new Promise((resolve, reject) => {
            server.close(error => error ? reject(error) : resolve());
        });
    }
}

testPublicAccountAuth()
    .then(() => console.log("Public account authentication: passed"))
    .catch(error => {
        console.error(error);
        process.exitCode = 1;
    });
