const API_URL = "https://pestuu-shops-production.up.railway.app";

const products = [
    { name: "Аватарка Premium", price: 99 },
    { name: "Логотип Premium", price: 249 },
    { name: "Telegram-банер", price: 149 },
    { name: "Іменна листівка", price: 79 },
    { name: "Ексклюзивний постер", price: 129 },
    { name: "Персональна заставка", price: 99 }
];

let cart = [];
let currentLanguage = "ua";

function getTelegramApp() {
    return window.Telegram?.WebApp;
}

function addToCart(index) {
    cart.push(index);
    updateCart();

    alert(currentLanguage === "ua"
        ? "Додано до кошика 💜"
        : "Added to cart 💜");
}

function removeFromCart(index) {
    cart.splice(index, 1);
    updateCart();
}

function updateCart() {
    document.getElementById("cartCount").textContent = cart.length;

    const container = document.getElementById("cartItems");
    container.innerHTML = "";

    if (cart.length === 0) {
        container.textContent = currentLanguage === "ua"
            ? "Твій кошик поки порожній."
            : "Your cart is empty.";
    }

    cart.forEach((productIndex, index) => {
        const product = products[productIndex];

        const item = document.createElement("div");
        item.className = "cart-item";

        const name = document.createElement("span");
        name.textContent = `${product.name} · ${product.price} грн`;

        const remove = document.createElement("button");
        remove.textContent = currentLanguage === "ua"
            ? "Видалити"
            : "Remove";

        remove.onclick = () => removeFromCart(index);

        item.append(name, remove);
        container.appendChild(item);
    });

    const total = cart.reduce(
        (sum, index) => sum + products[index].price, 0
    );

    document.getElementById("cartTotal").textContent = total + " грн";
}

function openCart() {
    updateCart();
    document.getElementById("cartModal").classList.add("active");
}

function closeCart() {
    document.getElementById("cartModal").classList.remove("active");
}


// ПОКАЗ РЕКВІЗИТІВ ДЛЯ ОПЛАТИ

function showPaymentDetails(card, total, orderId, initData) {
    const modalBox = document.querySelector("#cartModal .modal-box");

    modalBox.innerHTML = `
        <button class="close-btn" onclick="closeCart()">✕</button>

        <span class="eyebrow">PESTUU SHOP</span>

        <h2 style="margin:15px 0;">Оплата замовлення 💜</h2>

        <p style="margin-bottom:15px;">
            Замовлення №${orderId}
        </p>

        <div style="
            background:#171321;
            padding:20px;
            border-radius:15px;
            margin:15px 0;
            text-align:left;
        ">
            <p style="margin-bottom:10px;">
                Банк: <strong>${escapeHTML(card.bank)}</strong>
            </p>

            <p style="margin-bottom:10px;">
                Отримувач:
                <strong>${escapeHTML(card.recipient)}</strong>
            </p>

            <p style="margin-bottom:8px;">Номер картки:</p>

            <div style="
                font-size:20px;
                font-weight:bold;
                word-break:break-word;
                margin-bottom:12px;
            " id="paymentCardNumber">
                ${escapeHTML(card.card_number)}
            </div>

            <button class="main-btn" style="width:100%;"
                onclick="copyPaymentText('card')">
                📋 Скопіювати номер картки
            </button>

            <p style="margin:20px 0 8px;">Сума до оплати:</p>

            <div style="
                font-size:28px;
                font-weight:bold;
                margin-bottom:12px;
            ">
                ${total} грн
            </div>

            <button class="main-btn" style="width:100%;"
                onclick="copyPaymentText('amount')">
                📋 Скопіювати суму
            </button>
        </div>

        <p style="margin:15px 0;">
            Після переказу натисни кнопку нижче.
        </p>

        <button id="paidButton" class="main-btn" style="width:100%;">
            Я оплатив
        </button>

        <p style="font-size:12px;opacity:0.7;margin-top:15px;">
            Оплата перевіряється адміністратором вручну.
        </p>
    `;

    window.currentPayment = {
        orderId,
        initData,
        total
    };

    document.getElementById("paidButton").onclick =
        notifyPayment;
}


// ЗАХИСТ ТЕКСТУ

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}


// КОПІЮВАННЯ

async function copyPaymentText(type) {
    const payment = window.currentPayment;

    let text;

    if (type === "card") {
        const card = document.getElementById("paymentCardNumber");
        text = card.textContent.trim();
    } else {
        text = String(payment.total);
    }

    try {
        await navigator.clipboard.writeText(text);
        alert("Скопійовано 💜");
    } catch (error) {
        alert("Не вдалося скопіювати. Спробуй ще раз.");
    }
}


// ПОВІДОМЛЕННЯ ПРО ОПЛАТУ В TELEGRAM

async function notifyPayment() {
    const payment = window.currentPayment;
    const button = document.getElementById("paidButton");

    if (!payment || !payment.orderId) {
        alert("Не знайдено номер замовлення.");
        return;
    }

    button.disabled = true;
    button.textContent = "Надсилаємо...";

    try {
        const response = await fetch(
            API_URL + "/payment-notified",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    order_id: payment.orderId,
                    init_data: payment.initData
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.detail || "Помилка надсилання повідомлення"
            );
        }

        button.textContent = "Повідомлення надіслано ✓";

        alert(
            "Адміністратора повідомлено! 💜\n" +
            "Оплата буде перевірена вручну."
        );

    } catch (error) {
        button.disabled = false;
        button.textContent = "Я оплатив";

        alert(error.message);
    }
}


// ОФОРМЛЕННЯ ЗАМОВЛЕННЯ

async function checkout() {
    if (cart.length === 0) {
        alert("Кошик порожній!");
        return;
    }

    const telegram = getTelegramApp();

    if (!telegram || !telegram.initData) {
        alert("Відкрий магазин через Telegram-бота.");
        return;
    }

    const button = document.querySelector(".checkout-btn");

    button.disabled = true;
    button.textContent = "Надсилаємо...";

    try {
        const total = cart.reduce(
            (sum, index) => sum + products[index].price,
            0
        );

        const response = await fetch(API_URL + "/order", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                items: cart.map(index => ({
                    product_id: index
                })),
                init_data: telegram.initData
            })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.detail || "Помилка оформлення замовлення"
            );
        }

        const cardResponse = await fetch(
            API_URL + "/payment-card"
        );

        const cardData = await cardResponse.json();

        if (!cardResponse.ok) {
            throw new Error(
                cardData.detail || "Не вдалося отримати картку для оплати"
            );
        }

        if (!result.order_id) {
            throw new Error("Не отримано номер замовлення.");
        }

        cart = [];
        updateCart();

        showPaymentDetails(
            cardData.card,
            total,
            result.order_id,
            telegram.initData
        );

    } catch (error) {
        alert("Помилка: " + error.message);
    } finally {
        button.disabled = false;
        button.textContent = currentLanguage === "ua"
            ? "Оформити заявку"
            : "Send order request";
    }
}


// ЗМІНА МОВИ

function switchLanguage() {
    currentLanguage = currentLanguage === "ua" ? "en" : "ua";

    document.documentElement.lang = currentLanguage;

    document.querySelectorAll("[data-ua]").forEach(element => {
        element.innerHTML = element.getAttribute(
            "data-" + currentLanguage
        );
    });

    document.getElementById("languageBtn").textContent =
        currentLanguage === "ua" ? "UA / EN" : "EN / UA";

    updateCart();
}


// ІНІЦІАЛІЗАЦІЯ

document.getElementById("languageBtn")
    .addEventListener("click", switchLanguage);

document.getElementById("cartModal")
    .addEventListener("click", event => {
        if (event.target.id === "cartModal") {
            closeCart();
        }
    });

const telegram = getTelegramApp();

if (telegram) {
    telegram.ready();
    telegram.expand();
}

updateCart();
