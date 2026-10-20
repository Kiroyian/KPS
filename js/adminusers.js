document.addEventListener("DOMContentLoaded", () => {
    const openButton = document.getElementById("openAdminUserManagementModal");
    const modal = document.getElementById("adminUserManagementModal");
    const closeButton = modal?.querySelector(".modal-close");

    const addButton = document.getElementById("addAdminUserButton");
    const formContainer = document.getElementById("adminUserFormContainer");
    const form = document.getElementById("adminUserForm");

    const userIdInput = document.getElementById("adminUserId");
    const usernameInput = document.getElementById("adminUserUsername");
    const passwordInput = document.getElementById("adminUserPassword");
    const roleInput = document.getElementById("adminUserRole");
    const statusInput = document.getElementById("adminUserStatus");

    const cancelButton = document.getElementById("cancelAdminUserButton");
    const saveButton = document.getElementById("saveAdminUserButton");

    const tableBody = document.querySelector(
        "#adminUsersManagementTable tbody"
    );

    const USERS_API = "/api/users";

    let users = [];
    let currentUser = null;

    initializePermissions();

    // Open modal
    openButton?.addEventListener("click", async () => {
        if (!(await loadCurrentUser()) || !isSuperAdmin()) {
            alert("Super Admin access required.");
            return;
        }

        modal?.classList.remove("hidden");
        modal?.setAttribute("aria-hidden", "false");

        resetForm();
        await loadUsers();
    });

    // Close modal
    closeButton?.addEventListener("click", () => {
        closeModal();
    });

    // Add user
    addButton?.addEventListener("click", () => {
        resetForm();

        formContainer?.classList.remove("hidden");
        usernameInput?.focus();
    });

    // Cancel form
    cancelButton?.addEventListener("click", () => {
        resetForm();
    });

    // Submit form
    form?.addEventListener("submit", async event => {
        event.preventDefault();

        const username = usernameInput?.value.trim() || "";
        const password = passwordInput?.value || "";
        const role = roleInput?.value || "admin";
        const status = statusInput?.value || "active";
        const userId = userIdInput?.value || "";

        if (!username) {
            alert("Please enter a username.");
            return;
        }

        if (!userId && !password) {
            alert("Please enter a password for the new user.");
            return;
        }

        const payload = {
            username,
            role,
            status
        };

        if (password) {
            payload.password = password;
        }

        try {
            saveButton.disabled = true;
            saveButton.textContent = "Saving...";

            let response;

            if (userId) {
                response = await fetch(`${USERS_API}/${userId}`, {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    credentials: "include",
                    body: JSON.stringify(payload)
                });
            } else {
                response = await fetch(USERS_API, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    credentials: "include",
                    body: JSON.stringify({
                        ...payload,
                        password
                    })
                });
            }

            const data = await response.json();

            if (!response.ok || !data.success) {
                alert(data.message || "Unable to save user.");
                return;
            }

            alert(data.message);

            resetForm();
            await loadUsers();

        } catch (error) {
            console.error("Admin user save error:", error);
            alert("Unable to connect to the KPS server.");
        } finally {
            saveButton.disabled = false;
            saveButton.textContent = "Save User";
        }
    });

    // Load users
    async function loadUsers() {
        if (!tableBody) {
            return;
        }

        tableBody.innerHTML = `
            <tr>
                <td colspan="5">Loading users...</td>
            </tr>
        `;

        try {
            const response = await fetch(USERS_API, {
                method: "GET",
                credentials: "include"
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Failed to load users"
                );
            }

            users = data.users || [];

            renderUsers();

        } catch (error) {
            console.error("Admin user loading error:", error);

            tableBody.innerHTML = `
                <tr>
                    <td colspan="5">
                        Unable to load admin users.
                    </td>
                </tr>
            `;
        }
    }

    // Render user table
    function renderUsers() {
        if (!tableBody) {
            return;
        }

        if (!users.length) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="5">
                        No admin users found.
                    </td>
                </tr>
            `;

            return;
        }

        tableBody.innerHTML = users.map(user => {
            const userId = user._id;

            const createdDate = user.createdAt
                ? new Date(user.createdAt).toLocaleDateString()
                : "—";

            const roleLabel = user.role === "super_admin"
                ? "Super Admin"
                : user.role === "admin"
                    ? "Admin"
                    : "Staff";

            const statusLabel = user.status === "active"
                ? "Active"
                : "Inactive";

            const actions = isSuperAdmin()
                ? `
                    <button
                        type="button"
                        class="btn btn-outline edit-admin-user"
                        data-id="${userId}"
                    >
                        Edit
                    </button>
                    ${String(userId) === String(currentUser?.id)
                        ? `<button type="button" class="btn btn-outline" disabled>Delete</button>`
                        : `<button
                               type="button"
                               class="btn btn-outline delete-admin-user"
                               data-id="${userId}"
                           >
                               Delete
                           </button>`}
                `
                : "";

            return `
                <tr>
                    <td>${escapeHtml(user.username)}</td>

                    <td>${escapeHtml(roleLabel)}</td>

                    <td>${escapeHtml(statusLabel)}</td>

                    <td>${escapeHtml(createdDate)}</td>

                    <td>
                        ${actions}
                    </td>
                </tr>
            `;
        }).join("");

        attachUserActionHandlers();
    }

    // Edit and delete buttons
    function attachUserActionHandlers() {
        document.querySelectorAll(".edit-admin-user")
            .forEach(button => {
                button.addEventListener("click", () => {
                    editUser(button.dataset.id);
                });
            });

        document.querySelectorAll(".delete-admin-user")
            .forEach(button => {
                button.addEventListener("click", () => {
                    deleteUser(button.dataset.id);
                });
            });
    }

    // Edit user
    function editUser(id) {
        const user = users.find(item =>
            String(item._id) === String(id)
        );

        if (!user) {
            return;
        }

        userIdInput.value = user._id;
        usernameInput.value = user.username;
        passwordInput.value = "";

        roleInput.value =
            user.role === "super_admin"
                ? "admin"
                : user.role;

        statusInput.value = user.status;

        formContainer.classList.remove("hidden");

        usernameInput.focus();
    }

    // Delete user
    async function deleteUser(id) {
        const user = users.find(item =>
            String(item._id) === String(id)
        );

        if (!user) {
            return;
        }

        const confirmed = confirm(
            `Are you sure you want to delete "${user.username}"?`
        );

        if (!confirmed) {
            return;
        }

        try {
            const response = await fetch(
                `${USERS_API}/${id}`,
                {
                    method: "DELETE",
                    credentials: "include"
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                alert(
                    data.message ||
                    "Unable to delete user."
                );

                return;
            }

            alert(data.message);

            await loadUsers();

        } catch (error) {
            console.error("Admin user deletion error:", error);

            alert(
                "Unable to connect to the KPS server."
            );
        }
    }

    // Reset form
    function resetForm() {
        form?.reset();

        userIdInput.value = "";

        roleInput.value = "admin";
        statusInput.value = "active";

        formContainer?.classList.add("hidden");
    }

    // Close modal
    function closeModal() {
        modal?.classList.add("hidden");
        modal?.setAttribute("aria-hidden", "true");

        resetForm();
    }

    async function initializePermissions() {
        const authorized = await loadCurrentUser();
        openButton?.classList.toggle("hidden", !authorized || !isSuperAdmin());
    }

    async function loadCurrentUser() {
        try {
            const response = await fetch("/api/auth/me", {
                method: "GET",
                credentials: "include"
            });
            const data = await response.json();

            if (!response.ok || !data.authenticated || !data.user) {
                currentUser = null;
                return false;
            }

            currentUser = data.user;
            openButton?.classList.toggle("hidden", !isSuperAdmin());
            return true;
        } catch (error) {
            currentUser = null;
            openButton?.classList.add("hidden");
            console.error("Admin permission check error:", error);
            return false;
        }
    }

    function isSuperAdmin() {
        return currentUser?.role === "super_admin";
    }

    // Basic HTML escaping
    function escapeHtml(value) {
        return String(value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }
});