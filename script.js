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

async function copyText(text, button) {
    try {
        await navigator.clipboard.writeText(String(text));
        button.textContent = "Скопійовано ✓";
    } catch (error) {
        const input = document.createElement("textarea");
        input.value = String(text);
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        input.remove();
        button.textContent = "Скопійовано ✓";
    }

    setTimeout(() => {
        button.textContent = "Копіювати";
    }, 2000);
}

function showPaymentDetails(card, total, orderId) {
    const oldModal = document.getElementById("payment-modal");
    if (oldModal) oldModal.remove();

    const modal = document.createElement("div");
    modal.id = "payment-modal";

    modal.style.cssText = `
        position:fixed;
        inset:0;
        z-index:99999;
        background:rgba(0,0,0,0.88);
        display:flex;
        align-items:center;
        justify-content:center;
        padding:18px;
        overflow-y:auto;
    `;

    const box = document.createElement("div");
    box.style.cssText = `
        background:#1b1b24;
        color:white;
        padding:25px;
        border-radius:18px;
        width:100%;
        max-width:420px;
        font-family:Arial,sans-serif;
    `;

    const title = document.createElement("h2");
    title.textContent = "💳 Оплата замовлення";
    title.style.color = "#c084fc";

    const order = document.createElement("p");
    order.textContent = orderId
        ? `Замовлення №${orderId}`
        : "Ваше замовлення створено";

    const bank = document.createElement("p");
    bank.textContent = `Банк: ${card.bank}`;

    const numberLabel = document.createElement("p");
    numberLabel.textContent = "Номер картки:";

    const number = document.createElement("h3");
    number.textContent = card.card_number;
    number.style.wordBreak = "break-all";

    const copyCard = document.createElement("button");
    copyCard.textContent = "Копіювати";
    copyCard.style.cssText = "width:100%;margin-bottom:15px;";
    copyCard.onclick = () => copyText(card.card_number, copyCard);

    const recipient = document.createElement("p");
    recipient.textContent = `Отримувач: ${card.recipient}`;

    const amountLabel = document.createElement("p");
    amountLabel.textContent = "Точна сума до оплати:";

    const amount = document.createElement("h2");
    amount.textContent = `${total} грн`;
    amount.style.color = "#c084fc";

    const copyAmount = document.createElement("button");
    copyAmount.textContent = "Копіювати";
    copyAmount.style.cssText = "width:100%;margin-bottom:20px;";
    copyAmount.onclick = () => copyText(total, copyAmount);

    const note = document.createElement("p");
    note.textContent =
        "Після переказу адміністратор має вручну перевірити надходження та підтвердити оплату.";
    note.style.cssText = "color:#ccc;line-height:1.5;";

    const paidButton = document.createElement("button");
    paidButton.textContent = "Я оплатив";
    paidButton.style.cssText =
        "width:100%;margin-top:12px;background:#16a34a;";

    paidButton.onclick = () => {
        alert(
            "Дякуємо! Не надсилайте повторне замовлення. Оплата очікує ручної перевірки адміністратором. Натискання цієї кнопки поки не надсилає йому повідомлення."
        );
    };

    const closeButton = document.createElement("button");
    closeButton.textContent = "Закрити";
    closeButton.style.cssText =
        "width:100%;margin-top:10px;background:#555;";
    closeButton.onclick = () => modal.remove();

    box.append(
        title,
        order,
        bank,
        numberLabel,
        number,
        copyCard,
        recipient,
        amountLabel,
        amount,
        copyAmount,
        note,
        paidButton,
        closeButton
    );

    modal.appendChild(box);
    document.body.appendChild(modal);
}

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

    const total = cart.reduce(
        (sum, index) => sum + products[index].price, 0
    );

    try {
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
            throw new Error(result.detail || "Помилка замовлення");
        }

        cart = [];
        updateCart();
        closeCart();

        try {
            const cardResponse = await fetch(API_URL + "/payment-card");
            const cardData = await cardResponse.json();

            if (!cardResponse.ok || !cardData.card) {
                throw new Error("Активну картку не налаштовано");
            }

            showPaymentDetails(
                cardData.card,
                total,
                result.order_id || result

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
            throw new Error(result.detail || "Помилка замовлення");
        }

        alert("Замовлення успішно надіслано! 💜");

        cart = [];
        updateCart();
        closeCart();

    } catch (error) {
        alert("Не вдалося оформити замовлення: " + error.message);
    } finally {
        button.disabled = false;
        button.textContent = currentLanguage === "ua"
            ? "Оформити заявку"
            : "Send order request";
    }
}

function switchLanguage() {
    currentLanguage = currentLanguage === "ua" ? "en" : "ua";

    document.documentElement.lang = currentLanguage;

    document.querySelectorAll("[data-ua]").forEach(element => {
        element.innerHTML = element.getAttribute("data-" + currentLanguage);
    });

    document.getElementById("languageBtn").textContent =
        currentLanguage === "ua" ? "UA / EN" : "EN / UA";

    updateCart();
}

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
