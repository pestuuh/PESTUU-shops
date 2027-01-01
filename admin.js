const API_URL = "https://pestuu-shops-production.up.railway.app";

let token = localStorage.getItem("pestuu_admin_token");

const loginSection = document.getElementById("login-section");
const ordersSection = document.getElementById("orders-section");
const ordersList = document.getElementById("orders-list");

const statuses = [
    "Очікує оплати",
    "Оплачено",
    "У роботі",
    "Виконано",
    "Скасовано"
];

async function login() {
    const password = document.getElementById("password").value;
    const error = document.getElementById("login-error");

    error.textContent = "";

    try {
        const response = await fetch(`${API_URL}/admin/login`, {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({password})
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Помилка входу");
        }

        token = data.token;
        localStorage.setItem("pestuu_admin_token", token);

        showAdmin();
        loadOrders();

    } catch (err) {
        error.textContent = err.message;
    }
}

function showAdmin() {
    loginSection.hidden = true;
    ordersSection.hidden = false;
}

async function loadOrders() {
    ordersList.textContent = "Завантаження...";

    try {
        const response = await fetch(`${API_URL}/admin/orders`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Не вдалося завантажити замовлення");
        }

        ordersList.innerHTML = "";

        if (!data.orders.length) {
            ordersList.textContent = "Замовлень поки немає.";
            return;
        }

        data.orders.forEach(order => {
            const card = document.createElement("div");
            card.className = "order-card";

            const title = document.createElement("h3");
            title.textContent = `Замовлення №${order.id}`;

            const customer = document.createElement("p");
            customer.textContent = `Покупець: ${order.customer_name || "Невідомий"}`;

            const username = document.createElement("p");
            username.textContent = `Telegram: ${order.username ? "@" + order.username : "немає"}`;

            const products = document.createElement("p");
            products.textContent = "Товари: " + order.items.map(item =>
                `${item.name} (${item.price} грн)`
            ).join(", ");

            const total = document.createElement("p");
            total.textContent = `Сума: ${order.total} грн`;

            const select = document.createElement("select");

            statuses.forEach(status => {
                const option = document.createElement("option");
                option.value = status;
                option.textContent = status;
                if (status === order.status) option.selected = true;
                select.appendChild(option);
            });

            const save = document.createElement("button");
            save.textContent = "Зберегти статус";
            save.onclick = () => updateStatus(order.id, select.value);

            card.append(title, customer, username, products, total, select, save);
            ordersList.appendChild(card);
        });

    } catch (err) {
        ordersList.textContent = err.message;
    }
}

async function updateStatus(id, status) {
    try {
        const response = await fetch(`${API_URL}/admin/orders/${id}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({status})
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Не вдалося оновити статус");
        }

        alert("Статус оновлено!");
        loadOrders();

    } catch (err) {
        alert(err.message);
    }
}

function logout() {
    localStorage.removeItem("pestuu_admin_token");
    token = null;
    ordersSection.hidden = true;
    loginSection.hidden = false;
}

document.getElementById("login-btn").addEventListener("click", login);
document.getElementById("refresh-btn").addEventListener("click", loadOrders);
document.getElementById("logout-btn").addEventListener("click", logout);

if (token) {
    showAdmin();
    loadOrders();
}
