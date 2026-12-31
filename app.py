import os
import time
import hmac
import hashlib
import requests

from urllib.parse import parse_qsl
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel


app = FastAPI(title="PESTUU SHOP API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://pestuuh.github.io"
    ],
    allow_credentials=False,
    allow_methods=["POST", "GET"],
    allow_headers=["Content-Type"],
)

BOT_TOKEN = os.getenv("BOT_TOKEN")
ADMIN_CHAT_ID = os.getenv("ADMIN_CHAT_ID")

PRODUCTS = {
    0: ("Аватарка Premium", 99),
    1: ("Логотип Premium", 249),
    2: ("Telegram-банер", 149),
    3: ("Іменна листівка", 79),
    4: ("Ексклюзивний постер", 129),
    5: ("Персональна заставка", 99),
}


class OrderItem(BaseModel):
    product_id: int


class Order(BaseModel):
    items: list[OrderItem]
    init_data: str


def verify_telegram_data(init_data: str) -> bool:
    if not BOT_TOKEN or not init_data:
        return False

    try:
        data = dict(parse_qsl(init_data, keep_blank_values=True))
        received_hash = data.pop("hash", None)

        if not received_hash:
            return False

        auth_date = int(data.get("auth_date", "0"))

        if time.time() - auth_date > 86400:
            return False

        data_check_string = "\n".join(
            f"{key}={value}"
            for key, value in sorted(data.items())
        )

        secret_key = hmac.new(
            b"WebAppData",
            BOT_TOKEN.encode(),
            hashlib.sha256
        ).digest()

        calculated_hash = hmac.new(
            secret_key,
            data_check_string.encode(),
            hashlib.sha256
        ).hexdigest()

        return hmac.compare_digest(calculated_hash, received_hash)

    except Exception:
        return False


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

    if not verify_telegram_data(order.init_data):
        raise HTTPException(
            status_code=403,
            detail="Telegram verification failed"
        )

    if not order.items or len(order.items) > 20:
        raise HTTPException(
            status_code=400,
            detail="Invalid order"
        )

    total = 0
    lines = []

    for item in order.items:
        product = PRODUCTS.get(item.product_id)

        if product is None:
            raise HTTPException(
                status_code=400,
                detail="Unknown product"
            )

        name, price = product
        total += price
        lines.append(f"• {name} — {price} грн")

    message = (
        "💜 НОВЕ ЗАМОВЛЕННЯ PESTUU SHOP\n\n"
        + "\n".join(lines)
        + f"\n\n💰 Разом: {total} грн"
    )

    try:
        response = requests.post(
            f"https://api.telegram.org/bot{BOT_TOKEN}/sendMessage",
            json={
                "chat_id": ADMIN_CHAT_ID,
                "text": message
            },
            timeout=15
        )

        response.raise_for_status()

        if not response.json().get("ok"):
            raise Exception("Telegram rejected the message")

    except Exception:
        raise HTTPException(
            status_code=502,
            detail="Could not send order to Telegram"
        )

    return {
        "success": True,
        "message": "Order sent successfully"
    }
