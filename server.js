const express = require("express");
const { MongoClient } = require("mongodb");
const session = require("express-session");
require("dotenv").config();

const createAuthRoutes = require("./routes/authRoutes");
const createPublicAccountRoutes = require("./routes/publicAccountRoutes");
const createUserRoutes = require("./routes/userRoutes");
const createStudentRoutes = require("./routes/studentRoutes");
const createTimetableRoutes = require("./routes/timetableRoutes");
const createFeedbackRoutes = require("./routes/feedbackRoutes");
const createTeacherRoutes = require("./routes/teacherRoutes");
const createTeacherAssignmentRoutes = require("./routes/teacherAssignmentRoutes");
const createAttendanceRoutes = require("./routes/attendanceRoutes");

const app = express();
const PORT = 3000;

const MONGO_URI = "mongodb://127.0.0.1:27017";
const DB_NAME = "KPS";

const client = new MongoClient(MONGO_URI);

let db;

app.use(express.json());

app.use(session({
    secret: "KPS_LOCAL_SESSION_SECRET_CHANGE_LATER",
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: false,
        sameSite: "lax"
    }
}));

app.use(express.static(__dirname));

app.get("/api/health", async (req, res) => {
    try {
        await db.command({ ping: 1 });

        res.json({
            success: true,
            message: "KPS backend is running",
            database: DB_NAME
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Database connection failed"
        });
    }
});

async function startServer() {
    try {
        await client.connect();

        db = client.db(DB_NAME);

        await db.collection("publicAccounts").createIndex({ email: 1 }, { unique: true });
        await db.collection("attendance").createIndex({ studentId: 1, date: 1 }, { unique: true });
        app.use("/api/auth", createAuthRoutes(db));
        app.use("/api/account", createPublicAccountRoutes(db));
        app.use("/api/users", createUserRoutes(db));
        app.use("/api/students", createStudentRoutes(db));
        app.use("/api/timetable", createTimetableRoutes(db));
        app.use("/api/feedback", createFeedbackRoutes(db));
        app.use("/api/teachers", createTeacherRoutes(db));
        app.use("/api/teacherAssignments", createTeacherAssignmentRoutes(db));
        app.use("/api/attendance", createAttendanceRoutes(db));

        console.log("Connected to MongoDB");
        console.log(`Database: ${DB_NAME}`);

        app.listen(PORT, () => {
            console.log(`KPS backend running at http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error("Failed to connect to MongoDB:", error);
        process.exit(1);
    }
}

startServer();