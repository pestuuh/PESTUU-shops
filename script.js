const API_URL = "const API_URL = "https://pestuu-shops-production.up.railway.app";";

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
