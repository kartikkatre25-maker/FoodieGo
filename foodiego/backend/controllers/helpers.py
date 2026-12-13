import os
import uuid
from datetime import datetime, timezone
from werkzeug.utils import secure_filename
from flask import current_app
from database import db
from models import Notification, Coupon, Cart

socketio = None


def set_socketio(sio):
    global socketio
    socketio = sio


def emit_event(event: str, payload: dict, room: str = None):
    if socketio is not None:
        try:
            if room:
                socketio.emit(event, payload, to=room)
            else:
                socketio.emit(event, payload)
        except Exception as exc:
            print(f"[SocketIO emit error] {event}: {exc}")


def create_notification(user_id: int, title: str, message: str, notif_type: str = "order", order_id: int = None):
    notif = Notification(
        user_id=user_id,
        title=title,
        message=message,
        type=notif_type,
        order_id=order_id,
    )
    db.session.add(notif)
    db.session.flush()
    emit_event("notification", notif.to_dict(), room=f"user_{user_id}")
    return notif


def allowed_file(filename: str) -> bool:
    return (
        "." in filename
        and filename.rsplit(".", 1)[1].lower() in current_app.config["ALLOWED_EXTENSIONS"]
    )


def save_uploaded_file(file_storage) -> str:
    if not file_storage or not file_storage.filename:
        return None
    if not allowed_file(file_storage.filename):
        raise ValueError("Invalid file type. Allowed: png, jpg, jpeg, webp, svg, gif")
    upload_dir = current_app.config["UPLOAD_FOLDER"]
    os.makedirs(upload_dir, exist_ok=True)
    ext = file_storage.filename.rsplit(".", 1)[1].lower()
    safe_base = secure_filename(file_storage.filename.rsplit(".", 1)[0])[:40] or "food"
    unique_name = f"{safe_base}_{uuid.uuid4().hex[:10]}.{ext}"
    save_path = os.path.join(upload_dir, unique_name)
    file_storage.save(save_path)
    return f"/uploads/{unique_name}"


def evaluate_coupon(code: str, subtotal: float):
    """Validate coupon code on the backend and compute discount amount."""
    if not code:
        return None, 0.0, None
    coupon = Coupon.query.filter(db.func.upper(Coupon.code) == code.strip().upper()).first()
    if not coupon or not coupon.is_active:
        return None, 0.0, "Invalid or inactive coupon code"
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    if coupon.valid_from and now < coupon.valid_from:
        return None, 0.0, "This coupon is not active yet"
    if coupon.valid_until and now > coupon.valid_until:
        return None, 0.0, "This coupon has expired"
    if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
        return None, 0.0, "This coupon has reached its usage limit"
    if subtotal < coupon.min_order_amount:
        return (
            None,
            0.0,
            f"Minimum order amount of ₹{coupon.min_order_amount:.0f} required for {coupon.code}",
        )

    if coupon.discount_type == "percentage":
        discount = subtotal * (coupon.discount_value / 100.0)
        if coupon.max_discount_amount:
            discount = min(discount, coupon.max_discount_amount)
    else:
        discount = coupon.discount_value

    discount = round(min(discount, subtotal), 2)
    return coupon, discount, None


def calculate_order_totals(subtotal: float, coupon_code: str = None):
    subtotal = round(max(subtotal, 0.0), 2)
    if subtotal <= 0:
        return {
            "subtotal": 0.0,
            "delivery_charge": 0.0,
            "tax_amount": 0.0,
            "discount_amount": 0.0,
            "total_amount": 0.0,
            "coupon": None,
            "coupon_error": None,
        }

    delivery_charge = (
        0.0
        if subtotal >= current_app.config["FREE_DELIVERY_THRESHOLD"]
        else current_app.config["DELIVERY_CHARGE_BASE"]
    )
    tax_amount = round(subtotal * current_app.config["TAX_RATE"], 2)

    coupon, discount_amount, coupon_error = evaluate_coupon(coupon_code, subtotal)
    total_amount = round(max(subtotal + delivery_charge + tax_amount - discount_amount, 0.0), 2)

    return {
        "subtotal": subtotal,
        "delivery_charge": round(delivery_charge, 2),
        "tax_amount": tax_amount,
        "discount_amount": discount_amount,
        "total_amount": total_amount,
        "coupon": coupon,
        "coupon_error": coupon_error,
    }


def serialize_cart(cart: Cart, coupon_code: str = None):
    if not cart:
        return {
            "id": None,
            "restaurant_id": None,
            "restaurant_name": None,
            "restaurant_is_open": True,
            "items": [],
            "item_count": 0,
            "subtotal": 0.0,
            "delivery_charge": 0.0,
            "tax_amount": 0.0,
            "discount_amount": 0.0,
            "total_amount": 0.0,
            "coupon_code": None,
            "coupon_error": None,
        }

    items = [ci for ci in cart.items if ci.food_item is not None]
    subtotal = sum(ci.food_item.price * ci.quantity for ci in items)
    totals = calculate_order_totals(subtotal, coupon_code)
    return {
        "id": cart.id,
        "restaurant_id": cart.restaurant_id,
        "restaurant_name": cart.restaurant.name if cart.restaurant else None,
        "restaurant_is_open": cart.restaurant.is_open if cart.restaurant else True,
        "items": [ci.to_dict() for ci in items],
        "item_count": sum(ci.quantity for ci in items),
        "subtotal": totals["subtotal"],
        "delivery_charge": totals["delivery_charge"],
        "tax_amount": totals["tax_amount"],
        "discount_amount": totals["discount_amount"],
        "total_amount": totals["total_amount"],
        "coupon_code": totals["coupon"].code if totals["coupon"] else None,
        "coupon_error": totals["coupon_error"],
    }


def generate_order_number():
    return f"FG{datetime.now(timezone.utc).strftime('%y%m%d')}{uuid.uuid4().hex[:6].upper()}"


def emit_order_update(order, event_name="order_updated"):
    payload = order.to_dict()
    emit_event(event_name, payload, room=f"user_{order.customer_id}")
    if order.restaurant:
        emit_event(event_name, payload, room=f"restaurant_{order.restaurant_id}")
    if order.delivery_partner:
        emit_event(event_name, payload, room=f"partner_{order.delivery_partner_id}")
    emit_event(event_name, payload, room="admins")
    if order.status == "ready_for_pickup" and order.delivery_partner_id is None:
        emit_event("delivery_request", payload, room="delivery_partners")
