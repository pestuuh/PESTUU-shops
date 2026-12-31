// PESTUU SHOP

let currentLanguage = "ua";

const translations = {
    ua: {
        badge: "✦ DIGITAL STORE",
        title: "Твій стиль.<br>Твоя <span>унікальність.</span>",
        description: "Дизайн та цифрові подарунки, створені спеціально для тебе.",
        button: "Відкрити магазин →",
        assortment: "НАШ АСОРТИМЕНТ",
        choose: "Обирай своє ✨",
        design: "Аватарки, логотипи, банери та індивідуальний дизайн.",
        gifts: "Листівки, постери, заставки та особливі подарунки."
    },
    en: {
        badge: "✦ DIGITAL STORE",
        title: "Your style.<br>Your <span>uniqueness.</span>",
        description: "Design and digital gifts created especially for you.",
        button: "Open shop →",
        assortment: "OUR COLLECTION",
        choose: "Choose yours ✨",
        design: "Avatars, logos, banners and custom designs.",
        gifts: "Cards, posters, wallpapers and special gifts."
    }
};

function toggleLanguage() {
    currentLanguage = currentLanguage === "ua" ? "en" : "ua";

    const t = translations[currentLanguage];

    document.querySelector(".badge").innerHTML = t.badge;
    document.querySelector(".hero h1").innerHTML = t.title;
    document.querySelector(".hero p").textContent = t.description;
    document.querySelector(".main-button").textContent = t.button;
    document.querySelector(".section-heading > span").textContent = t.assortment;
    document.querySelector(".section-heading h2").textContent = t.choose;

    document.querySelectorAll(".category-card p")[0].textContent = t.design;
    document.querySelectorAll(".category-card p")[1].textContent = t.gifts;

    document.querySelector(".language").textContent =
        currentLanguage === "ua" ? "UA / EN" : "EN / UA";

    document.documentElement.lang = currentLanguage;
}

function showCategory(category) {
    if (category === "design") {
        alert(
            currentLanguage === "ua"
            ? "🎨 DESIGN\n\nНезабаром тут з'являться наші дизайни!"
            : "🎨 DESIGN\n\nOur designs will appear here soon!"
        );
    }

    if (category === "gifts") {
        alert(
            currentLanguage === "ua"
            ? "🎁 DIGITAL GIFTS\n\nНезабаром тут з'являться цифрові подарунки!"
            : "🎁 DIGITAL GIFTS\n\nDigital gifts will appear here soon!"
        );
    }
}

console.log("💜 PESTUU SHOP successfully loaded!");
