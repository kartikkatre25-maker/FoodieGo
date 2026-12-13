import uuid
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify, g, current_app
from database import db
from models import (
    Cart,
    CartItem,
    FoodItem,
    Address,
    Order,
    OrderItem,
    Payment,
    Review,
    Restaurant,
    DeliveryPartner,
)
from middleware.auth import roles_required
from controllers.helpers import (
    serialize_cart,
    calculate_order_totals,
    generate_order_number,
    create_notification,
    emit_order_update,
)

customer_bp = Blueprint("customer", __name__, url_prefix="/api/customer")


def _get_or_create_cart():
    cart = Cart.query.filter_by(customer_id=g.current_user.id).first()
    if not cart:
        cart = Cart(customer_id=g.current_user.id)
        db.session.add(cart)
        db.session.flush()
    return cart


# ---------- Cart ----------
@customer_bp.route("/cart", methods=["GET"])
@roles_required("customer")
def get_cart():
    coupon_code = request.args.get("coupon_code")
    cart = _get_or_create_cart()
    return jsonify({"cart": serialize_cart(cart, coupon_code)}), 200


@customer_bp.route("/cart/items", methods=["POST"])
@roles_required("customer")
def add_to_cart():
    data = request.get_json() or {}
    food_item_id = data.get("food_item_id")
    quantity = max(1, int(data.get("quantity", 1)))
    replace_cart = bool(data.get("replace_cart", False))

    food = FoodItem.query.get(food_item_id)
    if not food or not food.restaurant or not food.restaurant.is_approved:
        return jsonify({"error": "Food item not found"}), 404
    if not food.is_available or food.quantity <= 0:
        return jsonify({"error": "This item is currently out of stock"}), 400
    if not food.restaurant.is_open:
        return jsonify({"error": f"{food.restaurant.name} is currently closed"}), 400

    cart = _get_or_create_cart()

    # Enforce single-restaurant cart rule
    if cart.items and cart.restaurant_id and cart.restaurant_id != food.restaurant_id:
        if not replace_cart:
            return jsonify({
                "error": f"Your cart already contains items from {cart.restaurant.name}. Clear cart to add from {food.restaurant.name}?",
                "code": "DIFFERENT_RESTAURANT",
                "current_restaurant": cart.restaurant.name,
                "new_restaurant": food.restaurant.name,
            }), 409
        CartItem.query.filter_by(cart_id=cart.id).delete()
        cart.restaurant_id = food.restaurant_id

    cart.restaurant_id = food.restaurant_id
    existing = CartItem.query.filter_by(cart_id=cart.id, food_item_id=food.id).first()
    if existing:
        new_qty = existing.quantity + quantity
        if new_qty > food.quantity:
            return jsonify({"error": f"Only {food.quantity} available in stock"}), 400
        existing.quantity = new_qty
    else:
        if quantity > food.quantity:
            return jsonify({"error": f"Only {food.quantity} available in stock"}), 400
        db.session.add(CartItem(cart_id=cart.id, food_item_id=food.id, quantity=quantity))

    db.session.commit()
    return jsonify({"cart": serialize_cart(cart), "message": f"Added {food.name} to cart"}), 200


@customer_bp.route("/cart/items/<int:item_id>", methods=["PUT"])
@roles_required("customer")
def update_cart_item(item_id):
    cart = _get_or_create_cart()
    cart_item = CartItem.query.filter_by(id=item_id, cart_id=cart.id).first()
    if not cart_item:
        return jsonify({"error": "Cart item not found"}), 404

    data = request.get_json() or {}
    quantity = int(data.get("quantity", 1))
    if quantity <= 0:
        db.session.delete(cart_item)
    else:
        if cart_item.food_item and quantity > cart_item.food_item.quantity:
            return jsonify({"error": f"Only {cart_item.food_item.quantity} left in stock"}), 400
        cart_item.quantity = quantity

    db.session.flush()
    if not CartItem.query.filter_by(cart_id=cart.id).first():
        cart.restaurant_id = None
    db.session.commit()
    return jsonify({"cart": serialize_cart(cart)}), 200


@customer_bp.route("/cart/items/<int:item_id>", methods=["DELETE"])
@roles_required("customer")
def remove_cart_item(item_id):
    cart = _get_or_create_cart()
    cart_item = CartItem.query.filter_by(id=item_id, cart_id=cart.id).first()
    if not cart_item:
        return jsonify({"error": "Cart item not found"}), 404
    db.session.delete(cart_item)
    db.session.flush()
    if not CartItem.query.filter_by(cart_id=cart.id).first():
        cart.restaurant_id = None
    db.session.commit()
    return jsonify({"cart": serialize_cart(cart)}), 200


@customer_bp.route("/cart", methods=["DELETE"])
@roles_required("customer")
def clear_cart():
    cart = _get_or_create_cart()
    CartItem.query.filter_by(cart_id=cart.id).delete()
    cart.restaurant_id = None
    db.session.commit()
    return jsonify({"cart": serialize_cart(cart), "message": "Cart cleared"}), 200


# ---------- Addresses ----------
@customer_bp.route("/addresses", methods=["GET"])
@roles_required("customer")
def list_addresses():
    addrs = (
        Address.query.filter_by(user_id=g.current_user.id)
        .order_by(Address.is_default.desc(), Address.created_at.desc())
        .all()
    )
    return jsonify({"addresses": [a.to_dict() for a in addrs]}), 200


@customer_bp.route("/addresses", methods=["POST"])
@roles_required("customer")
def add_address():
    data = request.get_json() or {}
    address_line = (data.get("address_line") or "").strip()
    if not address_line:
        return jsonify({"error": "Address line is required"}), 400
    is_default = bool(data.get("is_default", False))
    if is_default:
        Address.query.filter_by(user_id=g.current_user.id).update({"is_default": False})
    addr = Address(
        user_id=g.current_user.id,
        label=(data.get("label") or "Home").strip(),
        address_line=address_line,
        city=(data.get("city") or "Bengaluru").strip(),
        pincode=(data.get("pincode") or "560001").strip(),
        landmark=(data.get("landmark") or "").strip(),
        is_default=is_default,
    )
    db.session.add(addr)
    db.session.commit()
    return jsonify({"address": addr.to_dict(), "message": "Address saved"}), 201


@customer_bp.route("/addresses/<int:address_id>", methods=["DELETE"])
@roles_required("customer")
def delete_address(address_id):
    addr = Address.query.filter_by(id=address_id, user_id=g.current_user.id).first()
    if not addr:
        return jsonify({"error": "Address not found"}), 404
    db.session.delete(addr)
    db.session.commit()
    return jsonify({"message": "Address deleted"}), 200


# ---------- Coupon preview ----------
@customer_bp.route("/coupons/apply", methods=["POST"])
@roles_required("customer")
def apply_coupon():
    data = request.get_json() or {}
    code = (data.get("code") or "").strip()
    cart = _get_or_create_cart()
    serialized = serialize_cart(cart, code)
    if serialized["coupon_error"]:
        return jsonify({"error": serialized["coupon_error"], "cart": serialized}), 400
    return jsonify({"cart": serialized, "message": f"Coupon {serialized['coupon_code']} applied!"}), 200


# ---------- Orders ----------
@customer_bp.route("/orders", methods=["POST"])
@roles_required("customer")
def place_order():
    data = request.get_json() or {}
    cart = _get_or_create_cart()
    cart_items = [ci for ci in cart.items if ci.food_item is not None]
    if not cart_items or not cart.restaurant_id:
        return jsonify({"error": "Your cart is empty"}), 400

    restaurant = Restaurant.query.get(cart.restaurant_id)
    if not restaurant or not restaurant.is_approved or not restaurant.is_open:
        return jsonify({"error": "Restaurant is currently unavailable or closed"}), 400

    # Resolve delivery address
    address_id = data.get("address_id")
    delivery_address_text = (data.get("delivery_address") or "").strip()
    addr = None
    if address_id:
        addr = Address.query.filter_by(id=address_id, user_id=g.current_user.id).first()
        if addr:
            delivery_address_text = addr.format_full()
    if not delivery_address_text:
        return jsonify({"error": "Please select or enter a delivery address"}), 400

    payment_method = (data.get("payment_method") or "cod").strip().lower()
    if payment_method not in ("cod", "upi"):
        return jsonify({"error": "Invalid payment method. Choose COD or UPI."}), 400
    upi_id = (data.get("upi_id") or "").strip()
    if payment_method == "upi" and ("@" not in upi_id or len(upi_id) < 5):
        return jsonify({"error": "Please enter a valid simulated UPI ID (e.g., name@upi)."}), 400

    # Strictly validate item availability & prices from DB on backend
    subtotal = 0.0
    for ci in cart_items:
        food = FoodItem.query.get(ci.food_item_id)
        if not food or not food.is_available or food.quantity < ci.quantity:
            return jsonify({"error": f"'{ci.food_item.name}' does not have enough stock."}), 400
        subtotal += food.price * ci.quantity

    coupon_code = (data.get("coupon_code") or "").strip() or None
    totals = calculate_order_totals(subtotal, coupon_code)
    if coupon_code and totals["coupon_error"]:
        return jsonify({"error": totals["coupon_error"]}), 400

    delivery_earning = round(
        current_app.config["DELIVERY_PARTNER_BASE_PAY"]
        + subtotal * current_app.config["DELIVERY_PARTNER_COMMISSION_RATE"],
        2,
    )

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    is_paid = payment_method == "upi"

    order = Order(
        order_number=generate_order_number(),
        customer_id=g.current_user.id,
        restaurant_id=restaurant.id,
        address_id=addr.id if addr else None,
        delivery_address_snapshot=delivery_address_text,
        delivery_instructions=(data.get("delivery_instructions") or "").strip(),
        status="placed",
        subtotal=totals["subtotal"],
        delivery_charge=totals["delivery_charge"],
        tax_amount=totals["tax_amount"],
        discount_amount=totals["discount_amount"],
        total_amount=totals["total_amount"],
        coupon_code=totals["coupon"].code if totals["coupon"] else None,
        payment_method=payment_method,
        payment_status="paid" if is_paid else "pending",
        delivery_earning=delivery_earning,
    )
    db.session.add(order)
    db.session.flush()

    for ci in cart_items:
        food = FoodItem.query.get(ci.food_item_id)
        line_total = round(food.price * ci.quantity, 2)
        db.session.add(
            OrderItem(
                order_id=order.id,
                food_item_id=food.id,
                food_name=food.name,
                price=food.price,
                quantity=ci.quantity,
                subtotal=line_total,
                is_veg=food.is_veg,
            )
        )
        food.quantity = max(0, food.quantity - ci.quantity)

    payment = Payment(
        order_id=order.id,
        user_id=g.current_user.id,
        payment_method=payment_method,
        amount=totals["total_amount"],
        status="paid" if is_paid else "pending",
        transaction_id=f"UPI-{uuid.uuid4().hex[:10].upper()}" if is_paid else None,
        upi_id=upi_id if is_paid else None,
        paid_at=now if is_paid else None,
    )
    db.session.add(payment)

    if totals["coupon"]:
        totals["coupon"].used_count += 1

    # Clear cart
    CartItem.query.filter_by(cart_id=cart.id).delete()
    cart.restaurant_id = None

    create_notification(
        restaurant.owner_id,
        "New Order Received!",
        f"Order {order.order_number} worth ₹{order.total_amount:.0f} placed by {g.current_user.name}.",
        "order",
        order.id,
    )
    create_notification(
        g.current_user.id,
        "Order Placed Successfully",
        f"Your order {order.order_number} from {restaurant.name} has been placed.",
        "order",
        order.id,
    )

    db.session.commit()
    emit_order_update(order, event_name="new_order")
    return jsonify({"order": order.to_dict(), "message": "Order placed successfully!"}), 201


@customer_bp.route("/orders", methods=["GET"])
@roles_required("customer")
def list_orders():
    orders = (
        Order.query.filter_by(customer_id=g.current_user.id)
        .order_by(Order.created_at.desc())
        .all()
    )
    return jsonify({"orders": [o.to_dict() for o in orders]}), 200


@customer_bp.route("/orders/<int:order_id>", methods=["GET"])
@roles_required("customer")
def get_order(order_id):
    order = Order.query.filter_by(id=order_id, customer_id=g.current_user.id).first()
    if not order:
        return jsonify({"error": "Order not found"}), 404
    return jsonify({"order": order.to_dict()}), 200


@customer_bp.route("/orders/<int:order_id>/cancel", methods=["POST"])
@roles_required("customer")
def cancel_order(order_id):
    order = Order.query.filter_by(id=order_id, customer_id=g.current_user.id).first()
    if not order:
        return jsonify({"error": "Order not found"}), 404
    if order.status not in ("placed", "accepted"):
        return jsonify(
            {"error": "Orders can only be cancelled before food preparation starts."}
        ), 400

    data = request.get_json() or {}
    order.status = "cancelled"
    order.cancellation_reason = (data.get("reason") or "Cancelled by customer").strip()
    if order.payment_method == "upi" and order.payment_status == "paid":
        order.payment_status = "refunded"
        if order.payment:
            order.payment.status = "refunded"

    for oi in order.items:
        if oi.food_item_id:
            fi = FoodItem.query.get(oi.food_item_id)
            if fi:
                fi.quantity += oi.quantity

    if order.restaurant:
        create_notification(
            order.restaurant.owner_id,
            "Order Cancelled",
            f"Customer cancelled order {order.order_number}.",
            "order",
            order.id,
        )

    db.session.commit()
    emit_order_update(order)
    return jsonify({"order": order.to_dict(), "message": "Order cancelled successfully"}), 200


# ---------- Reviews ----------
@customer_bp.route("/orders/<int:order_id>/review", methods=["POST"])
@roles_required("customer")
def submit_review(order_id):
    order = Order.query.filter_by(id=order_id, customer_id=g.current_user.id).first()
    if not order:
        return jsonify({"error": "Order not found"}), 404
    if order.status != "delivered":
        return jsonify({"error": "You can only review delivered orders."}), 400
    if order.review:
        return jsonify({"error": "You have already reviewed this order."}), 409

    data = request.get_json() or {}
    rest_rating = data.get("restaurant_rating")
    del_rating = data.get("delivery_rating")
    if rest_rating is not None:
        rest_rating = max(1, min(5, int(rest_rating)))
    if del_rating is not None:
        del_rating = max(1, min(5, int(del_rating)))

    review = Review(
        order_id=order.id,
        customer_id=g.current_user.id,
        restaurant_id=order.restaurant_id,
        delivery_partner_id=order.delivery_partner_id,
        restaurant_rating=rest_rating,
        delivery_rating=del_rating,
        comment=(data.get("comment") or "").strip(),
        complaint_flag=bool(data.get("complaint_flag", False)),
    )
    db.session.add(review)
    db.session.flush()

    # Recompute restaurant average rating
    if order.restaurant_id and rest_rating:
        rest = Restaurant.query.get(order.restaurant_id)
        if rest:
            ratings = [
                r.restaurant_rating
                for r in Review.query.filter_by(restaurant_id=rest.id).all()
                if r.restaurant_rating is not None
            ]
            if ratings:
                rest.rating = round(sum(ratings) / len(ratings), 2)
                rest.total_reviews = len(ratings)

    # Recompute delivery partner average rating
    if order.delivery_partner_id and del_rating:
        partner = DeliveryPartner.query.get(order.delivery_partner_id)
        if partner:
            ratings = [
                r.delivery_rating
                for r in Review.query.filter_by(delivery_partner_id=partner.id).all()
                if r.delivery_rating is not None
            ]
            if ratings:
                partner.rating = round(sum(ratings) / len(ratings), 2)

    db.session.commit()
    return jsonify({"review": review.to_dict(), "message": "Thank you for your feedback!"}), 201
