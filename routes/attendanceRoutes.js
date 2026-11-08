
const express = require("express");
const { ObjectId } = require("mongodb");

function createAttendanceRoutes(db) {
    const router = express.Router();

    const attendanceCollection = db.collection("attendance");

    const allowedClasses = [
        "Grade 1",
        "Grade 2",
        "Grade 3",
        "Grade 4",
        "Grade 5",
        "Grade 6",
        "Grade 7",
        "Grade 8",
        "Grade 9"
    ];

    const allowedStatuses = ["Present", "Absent", "Late"];

    // =====================================
    // ADMINISTRATOR ACCESS CONTROL
    // =====================================

    function requireAdmin(req, res, next) {
        if (!req.session.user) {
            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });
        }

        if (!["admin", "super_admin"].includes(req.session.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Administrator access required"
            });
        }

        next();
    }

    // =====================================
    // DATE VALIDATION
    // =====================================

    function isValidDate(date) {
        if (typeof date !== "string") {
            return false;
        }

        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            return false;
        }

        const parsedDate = new Date(`${date}T00:00:00.000Z`);

        return !Number.isNaN(parsedDate.getTime()) &&
            parsedDate.toISOString().slice(0, 10) === date;
    }

    // =====================================
    // GET CLASS ATTENDANCE
    // =====================================

    router.get("/", requireAdmin, async (req, res) => {
        try {
            const { class: studentClass, date } = req.query;

            if (!allowedClasses.includes(studentClass)) {
                return res.status(400).json({
                    success: false,
                    message: "Please select a valid class"
                });
            }

            if (!isValidDate(date)) {
                return res.status(400).json({
                    success: false,
                    message: "A valid attendance date is required"
                });
            }

            // Get registered students in the selected class
            const students = await db.collection("students")
                .find({ class: studentClass })
                .sort({ name: 1 })
                .toArray();

            // Get previously saved attendance
            const savedAttendance = await attendanceCollection
                .find({
                    class: studentClass,
                    date
                })
                .toArray();

            const attendanceMap = new Map(
                savedAttendance.map(record => [
                    record.studentId.toString(),
                    record.status
                ])
            );

            const result = students.map(student => ({
                studentId: student._id.toString(),
                name: student.name,
                admissionNo: student.admissionNo,
                class: student.class,
                status: attendanceMap.get(student._id.toString()) || ""
            }));

            res.json({
                success: true,
                class: studentClass,
                date,
                students: result
            });

        } catch (error) {
            console.error("Error loading attendance:", error);

            res.status(500).json({
                success: false,
                message: "Failed to load attendance"
            });
        }
    });

    // =====================================
    // SAVE OR UPDATE CLASS ATTENDANCE
    // =====================================

    router.post("/", requireAdmin, async (req, res) => {
        try {
            const {
                class: studentClass,
                date,
                attendance
            } = req.body;

            if (!allowedClasses.includes(studentClass)) {
                return res.status(400).json({
                    success: false,
                    message: "Please select a valid class"
                });
            }

            if (!isValidDate(date)) {
                return res.status(400).json({
                    success: false,
                    message: "A valid attendance date is required"
                });
            }

            if (!Array.isArray(attendance) || attendance.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: "Attendance records are required"
                });
            }

            // Retrieve the current registered students
            const students = await db.collection("students")
                .find({ class: studentClass })
                .toArray();

            if (students.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: "No students found in the selected class"
                });
            }

            // Ensure every registered student has one attendance entry
            if (attendance.length !== students.length) {
                return res.status(400).json({
                    success: false,
                    message: "Attendance must be recorded for every student in the class"
                });
            }

            const submittedIds = new Set();

            const studentMap = new Map(
                students.map(student => [
                    student._id.toString(),
                    student
                ])
            );

            const operations = [];

            for (const entry of attendance) {
                if (
                    !entry.studentId ||
                    !ObjectId.isValid(entry.studentId)
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid student ID"
                    });
                }

                if (!allowedStatuses.includes(entry.status)) {
                    return res.status(400).json({
                        success: false,
                        message: "Every student must have a valid attendance status"
                    });
                }

                const studentId = entry.studentId.toString();

                if (submittedIds.has(studentId)) {
                    return res.status(400).json({
                        success: false,
                        message: "Duplicate student attendance entry"
                    });
                }

                submittedIds.add(studentId);

                const student = studentMap.get(studentId);

                if (!student) {
                    return res.status(400).json({
                        success: false,
                        message: "A submitted student does not belong to the selected class"
                    });
                }

                // Save a snapshot of student details
                const attendanceRecord = {
                    studentId: student._id,
                    studentName: student.name,
                    admissionNo: student.admissionNo,
                    class: studentClass,
                    date,
                    status: entry.status,
                    updatedAt: new Date(),
                    updatedBy: req.session.user.username
                };

                operations.push({
                    updateOne: {
                        filter: {
                            studentId: student._id,
                            date
                        },
                        update: {
                            $set: attendanceRecord,
                            $setOnInsert: {
                                createdAt: new Date()
                            }
                        },
                        upsert: true
                    }
                });
            }

            // Confirm that no registered student was omitted
            if (submittedIds.size !== students.length) {
                return res.status(400).json({
                    success: false,
                    message: "Attendance must include every registered student"
                });
            }

            const result = await attendanceCollection.bulkWrite(
                operations,
                { ordered: true }
            );

            res.json({
                success: true,
                message: "Class attendance saved successfully",
                saved: result.upsertedCount + result.modifiedCount
            });

        } catch (error) {
            console.error("Error saving attendance:", error);

            res.status(500).json({
                success: false,
                message: "Failed to save attendance"
            });
        }
    });

    // =====================================
    // GET ATTENDANCE HISTORY
    // =====================================

    router.get("/history", requireAdmin, async (req, res) => {
        try {
            const { class: studentClass, from, to } = req.query;

            if (!allowedClasses.includes(studentClass)) {
                return res.status(400).json({
                    success: false,
                    message: "Please select a valid class"
                });
            }

            if (!isValidDate(from) || !isValidDate(to) || from > to) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a valid date range"
                });
            }

            const records = await attendanceCollection
                .find({
                    class: studentClass,
                    date: {
                        $gte: from,
                        $lte: to
                    }
                })
                .sort({ date: -1, studentName: 1 })
                .toArray();

            res.json({
                success: true,
                class: studentClass,
                from,
                to,
                records
            });

        } catch (error) {
            console.error("Error fetching attendance history:", error);

            res.status(500).json({
                success: false,
                message: "Failed to fetch attendance history"
            });
        }
    });

    return router;
}

module.exports = createAttendanceRoutes;
