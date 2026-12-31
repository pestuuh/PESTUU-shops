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

function addToCart(index) {
    cart.push(products[index]);
    updateCart();

    const message = currentLanguage === "ua"
        ? "Додано до кошика 💜"
        : "Added to cart 💜";

    alert(message);
}

function removeFromCart(index) {
    cart.splice(index, 1);
    updateCart();
}

function updateCart() {
    document.getElementById("cartCount").textContent = cart.length;

    const cartItems = document.getElementById("cartItems");
    const cartTotal = document.getElementById("cartTotal");

    cartItems.innerHTML = "";

    if (cart.length === 0) {
        cartItems.innerHTML = currentLanguage === "ua"
            ? "<p>Твій кошик поки порожній.</p>"
            : "<p>Your cart is empty.</p>";
    }

    cart.forEach((product, index) => {
        const item = document.createElement("div");
        item.className = "cart-item";

        const name = document.createElement("span");
        name.textContent = product.name + " · " + product.price + " грн";

        const removeButton = document.createElement("button");
        removeButton.textContent = currentLanguage === "ua" ? "Видалити" : "Remove";
        removeButton.onclick = () => removeFromCart(index);

        item.appendChild(name);
        item.appendChild(removeButton);
        cartItems.appendChild(item);
    });

    const total = cart.reduce((sum, product) => sum + product.price, 0);
    cartTotal.textContent = total + " грн";
}

function openCart() {
    updateCart();
    document.getElementById("cartModal").classList.add("active");
}

function closeCart() {
    document.getElementById("cartModal").classList.remove("active");
}

function checkout() {
    if (cart.length === 0) {
        alert(currentLanguage === "ua"
            ? "Спочатку додай товари до кошика."
            : "Add products to your cart first.");
        return;
    }

    const total = cart.reduce((sum, product) => sum + product.price, 0);

    const productList = cart
        .map(product => product.name + " - " + product.price + " грн")
        .join("\n");

    const message = currentLanguage === "ua"
        ? "Вітаю! Хочу замовити:\n" + productList + "\nРазом: " + total + " грн"
        : "Hello! I would like to order:\n" + productList + "\nTotal: " + total + " UAH";

    const telegramLink = "https://t.me/pestuu_bot?text=" + encodeURIComponent(message);

    window.open(telegramLink, "_blank");
}

function switchLanguage() {
    currentLanguage = currentLanguage === "ua" ? "en" : "ua";

    document.documentElement.lang = currentLanguage;

    document.querySelectorAll("[data-ua]").forEach(element => {
        const translation = element.getAttribute("data-" + currentLanguage);

        if (translation) {
            element.innerHTML = translation;
        }
    });

    document.getElementById("languageBtn").textContent =
        currentLanguage === "ua" ? "UA / EN" : "EN / UA";

    updateCart();
}

document.getElementById("languageBtn").addEventListener("click", switchLanguage);

document.getElementById("cartModal").addEventListener("click", function(event) {
    if (event.target === this) {
        closeCart();
    }
});

updateCart();
