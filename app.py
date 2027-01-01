import os
import time
import hmac
import hashlib
import json
import sqlite3
import secrets
from urllib.parse import parse_qsl

import requests
from fastapi import FastAPI, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel


app = FastAPI(title="PESTUU SHOP API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://pestuuh.github.io"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)

BOT_TOKEN = os.getenv("BOT_TOKEN")
ADMIN_CHAT_ID = os.getenv("ADMIN_CHAT_ID")
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD")
SESSION_SECRET = os.getenv("SESSION_SECRET")

DATABASE_PATH = os.getenv("DATABASE_PATH", "orders.db")

PRODUCTS = {
    0: ("Аватарка Premium", 99),
    1: ("Логотип Premium", 249),
    2: ("Telegram-банер", 149),
    3: ("Іменна листівка", 79),
    4: ("Ексклюзивний постер", 129),
    5: ("Персональна заставка", 99),
}

STATUSES = [
    "Очікує оплати",
    "Оплачено",
    "У роботі",
    "Виконано",
    "Скасовано",
]


def get_db():
    folder = os.path.dirname(DATABASE_PATH)
    if folder:
        os.makedirs(folder, exist_ok=True)

    conn = sqlite3.connect(DATABASE_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with get_db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                customer_name TEXT,
                username TEXT,
                items TEXT NOT NULL,
                total INTEGER NOT NULL,
                status TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                telegram_user_id TEXT,
                payment_notified_at INTEGER
            )
        """)

        columns = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(orders)").fetchall()
        }

        if "telegram_user_id" not in columns:
            conn.execute(
                "ALTER TABLE orders ADD COLUMN telegram_user_id TEXT"
            )

        if "payment_notified_at" not in columns:
            conn.execute(
                "ALTER TABLE orders ADD COLUMN payment_notified_at INTEGER"
            )


init_db()


class OrderItem(BaseModel):
    product_id: int


class Order(BaseModel):
    items: list[OrderItem]
    init_data: str


class StatusUpdate(BaseModel):
    status: str


class PaymentNotice(BaseModel):
    order_id: int
    init_data: str


def verify_telegram_data(init_data):
    if not BOT_TOKEN or not init_data:
        return None

    try:
        data = dict(parse_qsl(init_data, keep_blank_values=True))
        received_hash = data.pop("hash", None)

        if not received_hash:
            return None

        auth_date = int(data.get("auth_date", "0"))
        if time.time() - auth_date > 86400:
            return None

        check_string = "\n".join(
            f"{key}={value}" for key, value in sorted(data.items())
        )

        secret_key = hmac.new(
            b"WebAppData",
            BOT_TOKEN.encode(),
            hashlib.sha256
        ).digest()

        calculated_hash = hmac.new(
            secret_key,
            check_string.encode(),
            hashlib.sha256
        ).hexdigest()

        if not hmac.compare_digest(calculated_hash, received_hash):
            return None

        user = json.loads(data.get("user", "{}"))
        return user

    except Exception:
        return None


def make_token():
    expires = str(int(time.time()) + 86400)
    signature = hmac.new(
        SESSION_SECRET.encode(),
        expires.encode(),
        hashlib.sha256
    ).hexdigest()

    return expires + "." + signature


def verify_token(token):
    if not SESSION_SECRET or not token:
        return False

    try:
        expires, signature = token.split(".", 1)

        if int(expires) < int(time.time()):
            return False

        expected = hmac.new(
            SESSION_SECRET.encode(),
            expires.encode(),
            hashlib.sha256
        ).hexdigest()

        return hmac.compare_digest(signature, expected)

    except Exception:
        return False


def require_admin(authorization):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Потрібен вхід")

    token = authorization[7:]

    if not verify_token(token):
        raise HTTPException(status_code=401, detail="Сесія завершилася")


def init_cards_table():
    with get_db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS payment_cards (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                bank TEXT NOT NULL,
                card_number TEXT NOT NULL,
                recipient TEXT NOT NULL,
                active INTEGER NOT NULL DEFAULT 0
            )
        """)


init_cards_table()


@app.get("/admin/cards")
def get_cards(authorization: str = Header(None)):
    require_admin(authorization)

    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM payment_cards ORDER BY id DESC"
        ).fetchall()

    return {"cards": [dict(row) for row in rows]}


@app.post("/admin/cards")
def add_card(data: dict, authorization: str = Header(None)):
    require_admin(authorization)

    bank = str(data.get("bank", "")).strip()
    number = "".join(
        c for c in str(data.get("card_number", "")) if c.isdigit()
    )
    recipient = str(data.get("recipient", "")).strip()
    active = bool(data.get("active", False))

    if not bank or not recipient or not 12 <= len(number) <= 19:
        raise HTTPException(
            status_code=400,
            detail="Перевірте реквізити картки"
        )

    with get_db() as conn:
        if active:
            conn.execute("UPDATE payment_cards SET active = 0")

        cursor = conn.execute(
            """INSERT INTO payment_cards
            (bank, card_number, recipient, active)
            VALUES (?, ?, ?, ?)""",
            (bank, number, recipient, int(active))
        )

    return {"success": True, "id": cursor.lastrowid}


@app.patch("/admin/cards/{card_id}")
def edit_card(
    card_id: int,
    data: dict,
    authorization: str = Header(None)
):
    require_admin(authorization)

    with get_db() as conn:
        card = conn.execute(
            "SELECT * FROM payment_cards WHERE id = ?",
            (card_id,)
        ).fetchone()

        if not card:
            raise HTTPException(
                status_code=404,
                detail="Картку не знайдено"
            )

        bank = str(data.get("bank", card["bank"])).strip()
        number = "".join(
            c for c in str(data.get("card_number", card["card_number"]))
            if c.isdigit()
        )
        recipient = str(data.get("recipient", card["recipient"])).strip()
        active = bool(data.get("active", bool(card["active"])))

        if not bank or not recipient or not 12 <= len(number) <= 19:
            raise HTTPException(
                status_code=400,
                detail="Перевірте реквізити картки"
            )

        if active:
            conn.execute("UPDATE payment_cards SET active = 0")

        conn.execute(
            """UPDATE payment_cards
            SET bank = ?, card_number = ?, recipient = ?, active = ?
            WHERE id = ?""",
            (bank, number, recipient, int(active), card_id)
        )

    return {"success": True}


@app.delete("/admin/cards/{card_id}")
def delete_card(
    card_id: int,
    authorization: str = Header(None)
):
    require_admin(authorization)

    with get_db() as conn:
        cursor = conn.execute(
            "DELETE FROM payment_cards WHERE id = ?",
            (card_id,)
        )

        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="Картку не знайдено"
            )

    return {"success": True}


@app.get("/")
def home():
    return {"status": "PESTUU SHOP server is running"}


@app.post("/order")
def create_order(order: Order):
    if not BOT_TOKEN or not ADMIN_CHAT_ID:
        raise HTTPException(
            status_code=500,
            detail="Server configuration is incomplete"
        )

    user = verify_telegram_data(order.init_data)

    if user is None:
        raise HTTPException(
            status_code=403,
            detail="Telegram verification failed"
        )

    if not order.items or len(order.items) > 20:
        raise HTTPException(
            status_code=400,
            detail="Invalid order"
        )

    items = []
    total = 0

    for item in order.items:
        product = PRODUCTS.get(item.product_id)

        if product is None:
            raise HTTPException(
                status_code=400,
                detail="Unknown product"
            )

        name, price = product
        items.append({"name": name, "price": price})
        total += price

    customer_name = user.get("first_name", "Покупець")
    username = user.get("username", "")

    with get_db() as conn:
        cursor = conn.execute(
            """INSERT INTO orders
            (customer_name, username, items, total, status, created_at,
             telegram_user_id)
            VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (
                customer_name,
                username,
                json.dumps(items, ensure_ascii=False),
                total,
                "Очікує оплати",
                int(time.time()),
                str(user.get("id", ""))
            )
        )
        order_id = cursor.lastrowid

    lines = "\n".join(
        f"• {item['name']} — {item['price']} грн"
        for item in items
    )

    message = (
        f"💜 НОВЕ ЗАМОВЛЕННЯ №{order_id}\n\n"
        f"👤 Покупець: {customer_name}\n"
        f"Telegram: @{username or 'немає'}\n\n"
        f"{lines}\n\n"
        f"💰 Разом: {total} грн\n"
        f"Статус: Очікує оплати"
    )

    try:
        requests.post(
            f"https://api.telegram.org/bot{BOT_TOKEN}/sendMessage",
            json={"chat_id": ADMIN_CHAT_ID, "text": message},
            timeout=15
        )
    except Exception:
        pass

    return {
        "success": True,
        "message": "Order saved successfully",
        "order_id": order_id
    }


@app.post("/payment-notified")
def payment_notified(data: PaymentNotice):
    if not BOT_TOKEN or not ADMIN_CHAT_ID:
        raise HTTPException(
            status_code=500,
            detail="Server configuration is incomplete"
        )

    user = verify_telegram_data(data.init_data)

    if user is None or not user.get("id"):
        raise HTTPException(
            status_code=403,
            detail="Telegram verification failed"
        )

    with get_db() as conn:
        order = conn.execute(
            "SELECT * FROM orders WHERE id = ?",
            (data.order_id,)
        ).fetchone()

        if not order:
            raise HTTPException(
                status_code=404,
                detail="Замовлення не знайдено"
            )

        if str(order["telegram_user_id"] or "") != str(user["id"]):
            raise HTTPException(
                status_code=403,
                detail="Це замовлення належить іншому користувачу"
            )

        if order["payment_notified_at"]:
            return {
                "success": True,
                "already_notified": True,
                "message": "Адміністратора вже повідомлено"
            }

        customer_name = order["customer_name"] or "Покупець"
        username = order["username"] or ""
        total = order["total"]

    message = (
        f"💳 ПОКУПЕЦЬ ПОВІДОМИВ ПРО ОПЛАТУ\n\n"
        f"Замовлення №{data.order_id}\n"
        f"Покупець: {customer_name}\n"
        f"Telegram: @{username or 'немає'}\n"
        f"Сума: {total} грн\n\n"
        f"Перевірте надходження коштів вручну. "
        f"Статус замовлення не змінено."
    )

    try:
        response = requests.post(
            f"https://api.telegram.org/bot{BOT_TOKEN}/sendMessage",
            json={"chat_id": ADMIN_CHAT_ID, "text": message},
            timeout=15
        )
        response.raise_for_status()

        result = response.json()
        if not result.get("ok"):
            raise RuntimeError("Telegram не підтвердив надсилання")

    except Exception:
        raise HTTPException(
            status_code=502,
            detail="Не вдалося надіслати повідомлення адміністратору"
        )

    with get_db() as conn:
        conn.execute(
            "UPDATE orders SET payment_notified_at = ? WHERE id = ?",
            (int(time.time()), data.order_id)
        )

    return {
        "success": True,
        "message": "Адміністратора повідомлено"
    }


@app.post("/admin/login")
def admin_login(data: dict):
    if not ADMIN_PASSWORD or not SESSION_SECRET:
        raise HTTPException(
            status_code=500,
            detail="Admin configuration is incomplete"
        )

    password = str(data.get("password", ""))

    if not secrets.compare_digest(password, ADMIN_PASSWORD):
        raise HTTPException(
            status_code=401,
            detail="Неправильний пароль"
        )

    return {"success": True, "token": make_token()}


@app.get("/admin/orders")
def admin_orders(authorization: str = Header(None)):
    require_admin(authorization)

    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM orders ORDER BY id DESC"
        ).fetchall()

    orders = []

    for row in rows:
        orders.append({
            "id": row["id"],
            "customer_name": row["customer_name"],
            "username": row["username"],
            "items": json.loads(row["items"]),
            "total": row["total"],
            "status": row["status"],
            "created_at": row["created_at"],
        })

    return {"orders": orders}


@app.patch("/admin/orders/{order_id}")
def update_order_status(
    order_id: int,
    data: StatusUpdate,
    authorization: str = Header(None)
):
    require_admin(authorization)

    if data.status not in STATUSES:
        raise HTTPException(
            status_code=400,
            detail="Невідомий статус"
        )

    with get_db() as conn:
        cursor = conn.execute(
            "UPDATE orders SET status = ? WHERE id = ?",
            (data.status, order_id)
        )

        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="Замовлення не знайдено"
            )

    return {"success": True, "status": data.status}


@app.get("/payment-card")
def get_active_payment_card():
    with get_db() as conn:
        card = conn.execute(
            """
            SELECT bank, card_number, recipient
            FROM payment_cards
            WHERE active = 1
            LIMIT 1
            """
        ).fetchone()

    if not card:
        raise HTTPException(
            status_code=404,
            detail="Картка для оплати поки не налаштована"
        )

    return {"card": dict(card)}
