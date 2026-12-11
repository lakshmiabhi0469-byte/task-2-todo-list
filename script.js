
/* ==========================================
   TASKFLOW - PROFESSIONAL DARK SAAS
   Complete JavaScript Application
========================================== */

"use strict";

/* ---------- CONFIGURATION ---------- */

const STORAGE_KEY = "taskflow_tasks_v3";
const NOTIFICATION_KEY = "taskflow_notifications_v3";

const $ = (id) => document.getElementById(id);

let tasks = loadData(STORAGE_KEY, []);
let notifications = loadData(NOTIFICATION_KEY, []);

let currentView = "all";
let currentFilter = "all";
let editingTaskId = null;
let notificationPermission = "default";

/* ---------- STORAGE ---------- */

function loadData(key, fallback) {
    try {
        const data = JSON.parse(localStorage.getItem(key));
        return Array.isArray(data) ? data : fallback;
    } catch {
        return fallback;
    }
}

function saveTasks() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (error) {
        showToast("Unable to save tasks. Check browser storage.");
        console.error(error);
    }
}

function saveNotifications() {
    try {
        localStorage.setItem(
            NOTIFICATION_KEY,
            JSON.stringify(notifications)
        );
    } catch (error) {
        console.error(error);
    }
}

/* ---------- DATE HELPERS ---------- */

function todayString() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function formatDate(dateString) {
    if (!dateString) return "No deadline";

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) return "Invalid date";

    return date.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function isToday(dateString) {
    if (!dateString) return false;

    return dateString.slice(0, 10) === todayString();
}

function isOverdue(task) {
    return (
        !task.completed &&
        task.deadline &&
        new Date(task.deadline).getTime() < Date.now()
    );
}

/* ---------- UNIQUE IDS ---------- */

function createId() {
    if (window.crypto && crypto.randomUUID) {
        return crypto.randomUUID();
    }

    return Date.now().toString(36) +
        Math.random().toString(36).slice(2);
}

/* ---------- INITIALIZATION ---------- */

function initializeApp() {
    updateDate();
    updateGreeting();
    bindEvents();
    renderApp();

    // Check reminders while the application is open.
    checkReminders();
    setInterval(checkReminders, 30000);

    // Refresh dashboard when returning to the tab.
    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) {
            checkReminders();
            renderApp();
        }
    });

    console.log("TaskFlow initialized successfully.");
}

function updateDate() {
    $("currentDate").textContent =
        new Date().toLocaleDateString("en-IN", {
            weekday: "short",
            day: "numeric",
            month: "short",
            year: "numeric"
        });
}

function updateGreeting() {
    const hour = new Date().getHours();

    let greeting = "Good evening.";

    if (hour < 12) greeting = "Good morning.";
    else if (hour < 17) greeting = "Good afternoon.";

    $("welcomeTitle").textContent = greeting;
}

/* ---------- EVENT LISTENERS ---------- */

function bindEvents() {

    // Add task buttons
    [
        "addTaskTop",
        "addTaskInline",
        "emptyAddButton",
        "quickAdd"
    ].forEach(id => {
        $(id).addEventListener("click", () => openModal());
    });

    // Modal
    $("closeModal").addEventListener("click", closeModal);
    $("cancelModal").addEventListener("click", closeModal);

    $("taskModal").addEventListener("click", event => {
        if (event.target === $("taskModal")) {
            closeModal();
        }
    });

    $("taskForm").addEventListener("submit", saveTask);

    // Search
    $("searchInput").addEventListener("input", renderTasks);

    $("sidebarSearch").addEventListener("click", () => {
        $("searchInput").focus();
        $("searchInput").scrollIntoView({
            behavior: "smooth",
            block: "center"
        });
    });

    $("quickSearch").addEventListener("click", () => {
        $("searchInput").focus();
        $("searchInput").scrollIntoView({
            behavior: "smooth",
            block: "center"
        });
    });

    // Filters
    $("priorityFilter").addEventListener("change", renderTasks);
    $("sortFilter").addEventListener("change", renderTasks);

    document.querySelectorAll(".task-tab").forEach(button => {
        button.addEventListener("click", () => {
            currentFilter = button.dataset.filter;

            document.querySelectorAll(".task-tab").forEach(tab => {
                tab.classList.remove("active");
            });

            button.classList.add("active");
            renderTasks();
        });
    });

    // Sidebar views
    document.querySelectorAll(".nav-link[data-view]").forEach(button => {
        button.addEventListener("click", () => {
            currentView = button.dataset.view;

            document.querySelectorAll(".nav-link").forEach(link => {
                link.classList.remove("active");
            });

            button.classList.add("active");

            const labels = {
                all: "Overview",
                today: "My Day",
                upcoming: "Upcoming",
                completed: "Completed"
            };

            $("breadcrumb").textContent = labels[currentView];
            $("taskHeading").textContent =
                currentView === "all" ? "My Tasks" : labels[currentView];

            currentFilter = "all";

            document.querySelectorAll(".task-tab").forEach(tab => {
                tab.classList.toggle(
                    "active",
                    tab.dataset.filter === "all"
                );
            });

            renderTasks();
        });
    });

    // Upcoming
    $("viewAllUpcoming").addEventListener("click", () => {
        document.querySelector('[data-view="upcoming"]').click();
    });

    // Notifications
    $("notificationButton").addEventListener("click", toggleDrawer);
    $("sidebarNotifications").addEventListener("click", toggleDrawer);
    $("closeDrawer").addEventListener("click", toggleDrawer);

    $("clearNotifications").addEventListener("click", () => {
        notifications = [];
        saveNotifications();
        renderNotifications();
        showToast("Notifications cleared.");
    });

    $("quickReminder").addEventListener("click", enableNotifications);

    // Mobile sidebar
    $("menuToggle").addEventListener("click", () => {
        $("sidebar").classList.toggle("open");
    });

    document.addEventListener("click", event => {
        const sidebar = $("sidebar");

        if (
            window.innerWidth <= 650 &&
            sidebar.classList.contains("open") &&
            !sidebar.contains(event.target) &&
            !$("menuToggle").contains(event.target)
        ) {
            sidebar.classList.remove("open");
        }
    });

    // Keyboard shortcuts
    document.addEventListener("keydown", event => {

        if (
            (event.ctrlKey || event.metaKey) &&
            event.key.toLowerCase() === "k"
        ) {
            event.preventDefault();
            $("searchInput").focus();
        }

        if (event.key === "Escape") {
            closeModal();
            $("notificationDrawer").classList.remove("open");
        }

        if (
            (event.ctrlKey || event.metaKey) &&
            event.key.toLowerCase() === "n"
        ) {
            event.preventDefault();
            openModal();
        }
    });
}

/* ---------- MODAL ---------- */

function openModal(task = null) {

    editingTaskId = task ? task.id : null;

    $("taskForm").reset();

    $("modalTitle").textContent =
        task ? "Edit task" : "Create a new task";

    $("saveTask").textContent =
        task ? "Save changes" : "Create task";

    if (task) {
        $("taskName").value = task.title;
        $("taskDescription").value = task.description || "";
        $("taskPriority").value = task.priority;
        $("taskDeadline").value = task.deadline || "";
        $("taskReminder").value = String(task.reminder ?? "none");
    }

    $("taskModal").classList.add("open");

    setTimeout(() => $("taskName").focus(), 100);
}

function closeModal() {
    $("taskModal").classList.remove("open");
    editingTaskId = null;
}

/* ---------- CREATE / EDIT TASK ---------- */

function saveTask(event) {
    event.preventDefault();

    const title = $("taskName").value.trim();
    const description = $("taskDescription").value.trim();
    const priority = $("taskPriority").value;
    const deadline = $("taskDeadline").value;
    const reminder = $("taskReminder").value;

    if (!title) {
        showToast("Please enter a task title.");
        return;
    }

    if (
        deadline &&
        !Number.isFinite(new Date(deadline).getTime())
    ) {
        showToast("Please select a valid deadline.");
        return;
    }

    if (deadline && new Date(deadline).getTime() <= Date.now()) {
        showToast("Choose a future deadline.");
        return;
    }

    if (editingTaskId) {

        const task = tasks.find(item => item.id === editingTaskId);

        if (!task) return;

        task.title = title;
        task.description = description;
        task.priority = priority;
        task.deadline = deadline;
        task.reminder = reminder;
        task.reminderSent = false;
        task.updatedAt = Date.now();

        showToast("Task updated successfully.");

    } else {

        const newTask = {
            id: createId(),
            title,
            description,
            priority,
            deadline,
            reminder,
            completed: false,
            createdAt: Date.now(),
            updatedAt: Date.now(),
            completedAt: null,
            reminderSent: false
        };

        tasks.unshift(newTask);

        showToast("New task created successfully.");
    }

    saveTasks();
    closeModal();
    renderApp();
}

/* ---------- COMPLETE TASK ---------- */

function toggleTask(id) {

    const task = tasks.find(item => item.id === id);

    if (!task) return;

    task.completed = !task.completed;

    task.completedAt = task.completed ? Date.now() : null;

    task.reminderSent = task.completed
        ? true
        : false;

    saveTasks();
    renderApp();

    showToast(
        task.completed
            ? "Great work! Task completed."
            : "Task moved back to pending."
    );

    if (task.completed) {
        addNotification(
            "Task completed",
            `"${task.title}" has been completed.`
        );
    }
}

/* ---------- DELETE TASK ---------- */

function deleteTask(id) {

    const task = tasks.find(item => item.id === id);

    if (!task) return;

    const confirmed = confirm(
        `Delete "${task.title}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    tasks = tasks.filter(item => item.id !== id);

    saveTasks();
    renderApp();

    showToast("Task deleted.");
}

/* ---------- EDIT TASK ---------- */

function editTask(id) {

    const task = tasks.find(item => item.id === id);

    if (task) {
        openModal(task);
    }
}

/* ---------- RENDER APPLICATION ---------- */

function renderApp() {
    renderStatistics();
    renderTasks();
    renderUpcoming();
    renderNotifications();
}

/* ---------- STATISTICS ---------- */

function renderStatistics() {

    const total = tasks.length;
    const completed = tasks.filter(task => task.completed).length;
    const remaining = total - completed;

    const percentage = total === 0
        ? 0
        : Math.round((completed / total) * 100);

    $("totalTasks").textContent = total;
    $("completedTasks").textContent = completed;
    $("remainingTasks").textContent = remaining;

    $("progressText").textContent = percentage + "%";
    $("progressFill").style.width = percentage + "%";

    $("dailyProgress").textContent = percentage + "%";
    $("dailyProgressFill").style.width = percentage + "%";

    $("dailyCompleted").textContent = completed;
    $("dailyRemaining").textContent = remaining;

    $("todayCount").textContent =
        tasks.filter(task =>
            !task.completed && isToday(task.deadline)
        ).length;

    $("allCount").textContent = total;

    $("pendingCount").textContent = remaining;
    $("doneCount").textContent = completed;

    $("notificationCount").textContent = notifications.length;

    $("notificationDot").style.display =
        notifications.length > 0 ? "block" : "none";
}

/* ---------- FILTER TASKS ---------- */

function getFilteredTasks() {

    let result = [...tasks];

    const search = $("searchInput").value
        .trim()
        .toLowerCase();

    const priority = $("priorityFilter").value;

    // Search
    if (search) {
        result = result.filter(task =>
            task.title.toLowerCase().includes(search) ||
            (task.description || "").toLowerCase().includes(search)
        );
    }

    // Priority
    if (priority !== "all") {
        result = result.filter(task =>
            task.priority === priority
        );
    }

    // Main navigation
    if (currentView === "today") {
        result = result.filter(task =>
            isToday(task.deadline) && !task.completed
        );
    }

    if (currentView === "upcoming") {
        result = result.filter(task =>
            task.deadline &&
            !task.completed &&
            new Date(task.deadline).getTime() >= Date.now()
        );
    }

    if (currentView === "completed") {
        result = result.filter(task => task.completed);
    }

    // Task tabs
    if (currentFilter === "pending") {
        result = result.filter(task => !task.completed);
    }

    if (currentFilter === "completed") {
        result = result.filter(task => task.completed);
    }

    // Sorting
    const sort = $("sortFilter").value;

    if (sort === "newest") {
        result.sort((a, b) => b.createdAt - a.createdAt);
    }

    if (sort === "oldest") {
        result.sort((a, b) => a.createdAt - b.createdAt);
    }

    if (sort === "deadline") {
        result.sort((a, b) => {
            if (!a.deadline) return 1;
            if (!b.deadline) return -1;

            return new Date(a.deadline) - new Date(b.deadline);
        });
    }

    if (sort === "priority") {
        const weights = {
            High: 1,
            Medium: 2,
            Low: 3
        };

        result.sort((a, b) =>
            weights[a.priority] - weights[b.priority]
        );
    }

    return result;
}

/* ---------- RENDER TASK LIST ---------- */

function renderTasks() {

    const container = $("taskList");
    const emptyState = $("emptyState");

    container.replaceChildren();

    const filteredTasks = getFilteredTasks();

    if (filteredTasks.length === 0) {
        emptyState.style.display = "block";
        container.style.display = "none";

        const message = $("emptyState").querySelector("h3");

        message.textContent = tasks.length === 0
            ? "Nothing here yet"
            : "No matching tasks";

        return;
    }

    emptyState.style.display = "none";
    container.style.display = "block";

    filteredTasks.forEach(task => {

        const row = document.createElement("div");

        row.className = "task-row" +
            (task.completed ? " completed" : "");

        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.className = "task-check";
        checkbox.checked = task.completed;
        checkbox.setAttribute(
            "aria-label",
            `Complete ${task.title}`
        );

        checkbox.addEventListener("change", () => {
            toggleTask(task.id);
        });

        const details = document.createElement("div");
        details.className = "task-details";

        const title = document.createElement("span");
        title.className = "task-title";
        title.textContent = task.title;

        details.appendChild(title);

        if (task.description) {
            const description = document.createElement("span");

            description.className = "task-description";
            description.textContent = task.description;

            details.appendChild(description);
        }

        const priority = document.createElement("span");

        priority.className = "priority-badge priority-" +
            task.priority.toLowerCase();

        priority.textContent = task.priority;

        const date = document.createElement("span");
        date.className = "task-date";

        if (isOverdue(task)) {
            date.classList.add("overdue");
        }

        date.textContent = task.deadline
            ? formatDate(task.deadline)
            : "No deadline";

        const actions = document.createElement("div");
        actions.className = "task-actions";

        const editButton = createActionButton(
            "pencil",
            "Edit task",
            () => editTask(task.id)
        );

        const deleteButton = createActionButton(
            "trash-2",
            "Delete task",
            () => deleteTask(task.id)
        );

        deleteButton.classList.add("delete");

        actions.append(editButton, deleteButton);

        row.append(
            checkbox,
            details,
            priority,
            date,
            actions
        );

        container.appendChild(row);
    });

    refreshIcons();
}

/* ---------- ACTION BUTTONS ---------- */

function createActionButton(icon, label, callback) {

    const button = document.createElement("button");

    button.type = "button";
    button.className = "task-action";
    button.setAttribute("aria-label", label);
    button.title = label;

    const iconElement = document.createElement("i");

    iconElement.setAttribute("data-lucide", icon);

    button.appendChild(iconElement);

    button.addEventListener("click", callback);

    return button;
}

/* ---------- UPCOMING DEADLINES ---------- */

function renderUpcoming() {

    const container = $("upcomingList");

    container.replaceChildren();

    const upcoming = tasks
        .filter(task =>
            !task.completed &&
            task.deadline &&
            new Date(task.deadline).getTime() >= Date.now()
        )
        .sort((a, b) =>
            new Date(a.deadline) - new Date(b.deadline)
        )
        .slice(0, 5);

    if (upcoming.length === 0) {

        const message = document.createElement("p");

        message.className = "empty-small";
        message.textContent = "No upcoming deadlines.";

        container.appendChild(message);

        return;
    }

    upcoming.forEach(task => {

        const item = document.createElement("div");
        item.className = "upcoming-item";

        const details = document.createElement("div");

        const title = document.createElement("strong");
        title.textContent = task.title;

        const date = document.createElement("small");
        date.textContent = formatDate(task.deadline);

        details.append(title, date);

        const priority = document.createElement("span");

        priority.className = "upcoming-priority";
        priority.textContent = task.priority;

        item.append(details, priority);

        container.appendChild(item);
    });
}

/* ---------- NOTIFICATIONS ---------- */

function addNotification(title, message) {

    notifications.unshift({
        id: createId(),
        title,
        message,
        createdAt: Date.now()
    });

    notifications = notifications.slice(0, 50);

    saveNotifications();
    renderNotifications();
}

function renderNotifications() {

    const container = $("notificationList");

    container.replaceChildren();

    if (notifications.length === 0) {

        const empty = document.createElement("p");

        empty.className = "empty-small";
        empty.textContent = "You're all caught up!";

        container.appendChild(empty);

    } else {

        notifications.forEach(notification => {

            const item = document.createElement("div");

            item.className = "notification-item";

            const title = document.createElement("strong");
            title.textContent = notification.title;

            const message = document.createElement("p");
            message.textContent = notification.message;

            const time = document.createElement("p");

            time.textContent = new Date(
                notification.createdAt
            ).toLocaleString();

            item.append(title, message, time);

            container.appendChild(item);
        });
    }

    $("notificationCount").textContent = notifications.length;

    $("notificationDot").style.display =
        notifications.length > 0 ? "block" : "none";
}

function toggleDrawer() {
    $("notificationDrawer").classList.toggle("open");
}

/* ---------- BROWSER NOTIFICATIONS ---------- */

async function enableNotifications() {

    if (!("Notification" in window)) {
        showToast("Browser notifications are not supported.");
        return;
    }

    if (!window.isSecureContext) {
        showToast("Open TaskFlow through localhost or HTTPS.");
        return;
    }

    try {
        notificationPermission =
            await Notification.requestPermission();

        if (notificationPermission === "granted") {
            showToast("Browser notifications enabled!");
            addNotification(
                "Notifications enabled",
                "TaskFlow can now send browser reminders while active."
            );

        } else {
            showToast("Notification permission was not granted.");
        }

    } catch (error) {
        console.error(error);
        showToast("Unable to enable notifications.");
    }
}

/* ---------- REMINDER CHECKER ---------- */

function checkReminders() {

    if (Notification.permission !== "granted") {
        return;
    }

    const now = Date.now();

    tasks.forEach(task => {

        if (
            task.completed ||
            !task.deadline ||
            task.reminder === "none" ||
            task.reminderSent
        ) {
            return;
        }

        const deadline = new Date(task.deadline).getTime();

        const reminderMinutes = Number(task.reminder);

        const reminderTime =
            deadline - reminderMinutes * 60 * 1000;

        if (
            now >= reminderTime &&
            now <= deadline
        ) {

            sendBrowserNotification(
                "TaskFlow reminder",
                `${task.title} is due ${reminderMinutes === 0
                    ? "now"
                    : "soon"}.`
            );

            task.reminderSent = true;

            addNotification(
                "Task reminder",
                `${task.title} is due soon.`
            );
        }
    });

    saveTasks();
}

function sendBrowserNotification(title, message) {

    if (Notification.permission !== "granted") return;

    try {
        new Notification(title, {
            body: message,
            tag: "taskflow-" + Date.now()
        });
    } catch (error) {
        console.error("Notification error:", error);
    }
}

/* ---------- TOAST MESSAGES ---------- */

function showToast(message) {

    const container = $("toastContainer");

    const toast = document.createElement("div");

    toast.className = "toast";
    toast.textContent = message;

    container.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3000);
}

/* ---------- ICON REFRESH ---------- */

function refreshIcons() {

    if (window.lucide) {
        lucide.createIcons();
    }
}

/* ---------- START APPLICATION ---------- */

document.addEventListener("DOMContentLoaded", initializeApp);
