// ===== КЕРУВАННЯ КАРТКАМИ =====

function setupCardsPanel() {
    if (document.getElementById("cards-section")) return;

    const section = document.createElement("section");
    section.id = "cards-section";
    section.innerHTML = `
        <h2>💳 КАРТКИ</h2>
        <p>Керування реквізитами для оплати</p>

        <input id="card-bank" placeholder="Банк (наприклад Monobank)">
        <input id="card-number" placeholder="Номер картки" inputmode="numeric">
        <input id="card-recipient" placeholder="Ім'я отримувача">

        <label>
            <input type="checkbox" id="card-active" style="width:auto">
            Зробити активною
        </label>

        <button id="add-card-btn">Додати картку</button>
        <div id="cards-list">Завантаження карток...</div>
    `;

    ordersSection.insertBefore(section, ordersList);

    document.getElementById("add-card-btn").onclick = addPaymentCard;

    loadPaymentCards();
}

async function loadPaymentCards() {
    const list = document.getElementById("cards-list");
    if (!list) return;

    list.textContent = "Завантаження...";

    try {
        const response = await fetch(`${API_URL}/admin/cards`, {
            headers: {"Authorization": `Bearer ${token}`}
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || "Помилка");

        list.innerHTML = "";

        if (!data.cards.length) {
            list.textContent = "Карток поки немає.";
            return;
        }

        data.cards.forEach(card => {
            const box = document.createElement("div");
            box.className = "order-card";

            const title = document.createElement("h3");
            title.textContent = `${card.bank} ${card.active ? "🟢 Активна" : ""}`;

            const number = document.createElement("p");
            number.textContent = `Картка: ${card.card_number}`;

            const recipient = document.createElement("p");
            recipient.textContent = `Отримувач: ${card.recipient}`;

            const activate = document.createElement("button");
            activate.textContent = "Зробити активною";
            activate.onclick = () => updatePaymentCard(card.id, {active: true});

            const edit = document.createElement("button");
            edit.textContent = "Редагувати";
            edit.style.marginLeft = "8px";
            edit.onclick = () => editPaymentCard(card);

            const remove = document.createElement("button");
            remove.textContent = "Видалити";
            remove.style.marginLeft = "8px";
            remove.onclick = () => {
                if (confirm("Видалити цю картку?")) {
                    deletePaymentCard(card.id);
                }
            };

            box.append(title, number, recipient, activate, edit, remove);
            list.appendChild(box);
        });

    } catch (error) {
        list.textContent = error.message;
    }
}

async function addPaymentCard() {
    const bank = document.getElementById("card-bank").value.trim();
    const card_number = document.getElementById("card-number").value.trim();
    const recipient = document.getElementById("card-recipient").value.trim();
    const active = document.getElementById("card-active").checked;

    if (!bank || !card_number || !recipient) {
        alert("Заповни всі поля.");
        return;
    }

    try {
        const response = await fetch(`${API_URL}/admin/cards`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({bank, card_number, recipient, active})
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || "Помилка");

        document.getElementById("card-bank").value = "";
        document.getElementById("card-number").value = "";
        document.getElementById("card-recipient").value = "";
        document.getElementById("card-active").checked = false;

        alert("Картку додано!");
        loadPaymentCards();

    } catch (error) {
        alert(error.message);
    }
}

async function updatePaymentCard(id, changes) {
    try {
        const response = await fetch(`${API_URL}/admin/cards/${id}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify(changes)
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || "Помилка");

        alert("Картку оновлено!");
        loadPaymentCards();

    } catch (error) {
        alert(error.message);
    }
}

function editPaymentCard(card) {
    const bank = prompt("Назва банку:", card.bank);
    if (bank === null) return;

    const card_number = prompt("Номер картки:", card.card_number);
    if (card_number === null) return;

    const recipient = prompt("Ім'я отримувача:", card.recipient);
    if (recipient === null) return;

    updatePaymentCard(card.id, {
        bank,
        card_number,
        recipient,
        active: Boolean(card.active)
    });
}

async function deletePaymentCard(id) {
    try {
        const response = await fetch(`${API_URL}/admin/cards/${id}`, {
            method: "DELETE",
            headers: {"Authorization": `Bearer ${token}`}
        });

        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || "Помилка");

        alert("Картку видалено!");
        loadPaymentCards();

    } catch (error) {
        alert(error.message);
    }
}

const originalShowAdmin = showAdmin;

showAdmin = function() {
    originalShowAdmin();
    setupCardsPanel();
};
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
