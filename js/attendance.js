
// ===============================
// Student Attendance Management
// ===============================

document.addEventListener("DOMContentLoaded", () => {

    const openAttendanceButton = document.getElementById("openAttendanceModal");
    const attendanceModal = document.getElementById("attendanceModal");

    const closeAttendanceButton = attendanceModal?.querySelector(
        '[data-modal="attendanceModal"]'
    );

    const attendanceClass = document.getElementById("attendanceClass");
    const attendanceDate = document.getElementById("attendanceDate");
    const loadAttendanceButton = document.getElementById("loadAttendanceButton");
    const saveAttendanceButton = document.getElementById("saveAttendanceButton");

    if (saveAttendanceButton) {
    saveAttendanceButton.textContent = "Save Attendance";
    saveAttendanceButton.disabled = false;
}

    const attendanceTableBody = document.getElementById("attendanceTableBody");

    // ===============================
    // OPEN ATTENDANCE MODAL
    // ===============================

    function openAttendanceModal() {
        if (!attendanceModal) return;

        attendanceModal.classList.remove("hidden");
        attendanceModal.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";
    }

    // ===============================
    // CLOSE ATTENDANCE MODAL
    // ===============================

    function closeAttendanceModal() {
        if (!attendanceModal) return;

        attendanceModal.classList.add("hidden");
        attendanceModal.setAttribute("aria-hidden", "true");
        document.body.style.overflow = "";
    }

    if (openAttendanceButton) {
        openAttendanceButton.addEventListener("click", openAttendanceModal);
    }

    if (closeAttendanceButton) {
        closeAttendanceButton.addEventListener("click", closeAttendanceModal);
    }

    if (attendanceModal) {
        attendanceModal.addEventListener("click", (event) => {
            if (event.target === attendanceModal) {
                closeAttendanceModal();
            }
        });
    }

    // ===============================
    // SET DEFAULT ATTENDANCE DATE
    // ===============================

    if (attendanceDate) {
        const today = new Date();
        const localDate = [
            today.getFullYear(),
            String(today.getMonth() + 1).padStart(2, "0"),
            String(today.getDate()).padStart(2, "0")
        ].join("-");

        attendanceDate.value = localDate;
    }

    // ===============================
    // DISPLAY STUDENT ATTENDANCE
    // ===============================

    function renderAttendanceStudents(students) {

        attendanceTableBody.innerHTML = "";

        if (students.length === 0) {
            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 4;
            cell.textContent = "No students found in this class.";

            row.appendChild(cell);
            attendanceTableBody.appendChild(row);

            return;
        }

        students.forEach(student => {

            const row = document.createElement("tr");
            row.dataset.studentId = student.studentId;

            const nameCell = document.createElement("td");
            nameCell.textContent = student.name || "";

            const admissionCell = document.createElement("td");
            admissionCell.textContent = student.admissionNo || "";

            const classCell = document.createElement("td");
            classCell.textContent = student.class || "";

            const statusCell = document.createElement("td");

            const statusSelect = document.createElement("select");
            statusSelect.className = "attendance-status-select";

            const statuses = ["", "Present", "Absent", "Late"];

            statuses.forEach(status => {
                const option = document.createElement("option");

                option.value = status;
                option.textContent = status || "Select status";

                statusSelect.appendChild(option);
            });

            statusSelect.value = student.status || "";

            statusCell.appendChild(statusSelect);

            row.appendChild(nameCell);
            row.appendChild(admissionCell);
            row.appendChild(classCell);
            row.appendChild(statusCell);

            attendanceTableBody.appendChild(row);

        });
    }

    // ===============================
    // LOAD CLASS ATTENDANCE
    // ===============================

    async function loadAttendance() {

        const selectedClass = attendanceClass.value;
        const selectedDate = attendanceDate.value;

        if (!selectedClass) {
            alert("Please select a class.");
            return;
        }

        if (!selectedDate) {
            alert("Please select an attendance date.");
            return;
        }

        loadAttendanceButton.disabled = true;
        loadAttendanceButton.textContent = "Loading...";

        attendanceTableBody.innerHTML = "";

        try {

            const response = await fetch(
                `/api/attendance?class=${encodeURIComponent(selectedClass)}&date=${encodeURIComponent(selectedDate)}`,
                {
                    method: "GET",
                    credentials: "same-origin"
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to load attendance.");
            }

            renderAttendanceStudents(data.students);

        } catch (error) {

            console.error("Error loading attendance:", error);

            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 4;
            cell.textContent = error.message || "Unable to load students.";

            row.appendChild(cell);
            attendanceTableBody.appendChild(row);

            alert(error.message || "Unable to load attendance.");

        } finally {

            loadAttendanceButton.disabled = false;
            loadAttendanceButton.textContent = "Load Students";

        }
    }

    // SAVE CLASS ATTENDANCE
async function saveAttendance() {

    const selectedClass = attendanceClass.value;
    const selectedDate = attendanceDate.value;

    if (!selectedClass || !selectedDate) {
        alert("Please select a class and attendance date.");
        return;
    }

    const rows = attendanceTableBody.querySelectorAll(
        "tr[data-student-id]"
    );

    if (rows.length === 0) {
        alert("Please load students before saving attendance.");
        return;
    }

    const attendance = [];

    for (const row of rows) {

        const studentId = row.dataset.studentId;

        const statusSelect = row.querySelector(
            ".attendance-status-select"
        );

        const status = statusSelect.value;

        if (!status) {
            alert("Please select an attendance status for every student.");
            return;
        }

        attendance.push({
            studentId,
            status
        });
    }

    saveAttendanceButton.disabled = true;
    saveAttendanceButton.textContent = "Saving...";

    try {

        const response = await fetch("/api/attendance", {
            method: "POST",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                class: selectedClass,
                date: selectedDate,
                attendance
            })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Failed to save attendance.");
        }

        alert(data.message || "Attendance saved successfully.");

    } catch (error) {

        console.error("Error saving attendance:", error);

        alert(error.message || "Unable to save attendance.");

    } finally {

        saveAttendanceButton.disabled = false;
        saveAttendanceButton.textContent = "Save Attendance";

    }
}

    if (loadAttendanceButton) {
        loadAttendanceButton.addEventListener("click", loadAttendance);
    }

    if (saveAttendanceButton) {
        saveAttendanceButton.addEventListener("click", saveAttendance);
    }

});
