from datetime import datetime, timedelta, timezone
from flask import Blueprint, request, jsonify, g
from database import db
from models import Restaurant, FoodItem, Category, Order, DeliveryPartner
from middleware.auth import roles_required
from controllers.helpers import save_uploaded_file, create_notification, emit_order_update

restaurant_bp = Blueprint("restaurant", __name__, url_prefix="/api/restaurant")


def _get_owner_restaurant():
    rest = Restaurant.query.filter_by(owner_id=g.current_user.id).first()
    if not rest:
        return None
    return rest


@restaurant_bp.route("/profile", methods=["GET"])
@roles_required("restaurant_owner")
def get_profile():
    rest = _get_owner_restaurant()
    if not rest:
        return jsonify({"error": "Restaurant profile not found"}), 404
    return jsonify({"restaurant": rest.to_dict()}), 200


@restaurant_bp.route("/profile", methods=["PUT"])
@roles_required("restaurant_owner")
def update_profile():
    rest = _get_owner_restaurant()
    if not rest:
        return jsonify({"error": "Restaurant profile not found"}), 404

    if request.content_type and "multipart/form-data" in request.content_type:
        data = request.form
        image_file = request.files.get("image")
        if image_file and image_file.filename:
            try:
                rest.image_url = save_uploaded_file(image_file)
            except ValueError as e:
                return jsonify({"error": str(e)}), 400
    else:
        data = request.get_json() or {}

    for field in ("name", "description", "cuisine_type", "address", "city", "phone"):
        if field in data and data.get(field) is not None:
            setattr(rest, field, str(data.get(field)).strip())

    if "is_open" in data:
        val = data.get("is_open")
        rest.is_open = val if isinstance(val, bool) else str(val).lower() in ("true", "1", "yes")
    if "delivery_time_mins" in data:
        try:
            rest.delivery_time_mins = max(10, int(data.get("delivery_time_mins")))
        except ValueError:
            pass
    if "min_order_amount" in data:
        try:
            rest.min_order_amount = max(0.0, float(data.get("min_order_amount")))
        except ValueError:
            pass

    db.session.commit()
    return jsonify({"restaurant": rest.to_dict(), "message": "Restaurant profile updated"}), 200


@restaurant_bp.route("/foods", methods=["GET"])
@roles_required("restaurant_owner")
def get_foods():
    rest = _get_owner_restaurant()
    if not rest:
        return jsonify({"error": "Restaurant profile not found"}), 404
    items = FoodItem.query.filter_by(restaurant_id=rest.id).order_by(FoodItem.created_at.desc()).all()
    return jsonify({"foods": [i.to_dict() for i in items]}), 200


@restaurant_bp.route("/foods", methods=["POST"])
@roles_required("restaurant_owner")
def create_food():
    rest = _get_owner_restaurant()
    if not rest:
        return jsonify({"error": "Restaurant profile not found"}), 404

    if request.content_type and "multipart/form-data" in request.content_type:
        data = request.form
        image_file = request.files.get("image")
        try:
            image_url = save_uploaded_file(image_file) if (image_file and image_file.filename) else ""
        except ValueError as e:
            return jsonify({"error": str(e)}), 400
    else:
        data = request.get_json() or {}
        image_url = (data.get("image_url") or "").strip()

    name = (data.get("name") or "").strip()
    if not name:
        return jsonify({"error": "Food item name is required"}), 400
    try:
        price = float(data.get("price", 0))
        if price <= 0:
            raise ValueError()
    except (ValueError, TypeError):
        return jsonify({"error": "Valid positive price is required"}), 400

    quantity = int(data.get("quantity", 25)) if str(data.get("quantity", "")).strip() != "" else 25
    is_veg_raw = data.get("is_veg", True)
    is_veg = is_veg_raw if isinstance(is_veg_raw, bool) else str(is_veg_raw).lower() in ("true", "1", "yes")
    is_avail_raw = data.get("is_available", True)
    is_available = (
        is_avail_raw if isinstance(is_avail_raw, bool) else str(is_avail_raw).lower() in ("true", "1", "yes")
    )
    category_id = data.get("category_id")
    if category_id:
        category_id = int(category_id)
        if not Category.query.get(category_id):
            category_id = None
    else:
        category_id = None

    item = FoodItem(
        restaurant_id=rest.id,
        category_id=category_id,
        name=name,
        description=(data.get("description") or "").strip(),
        price=round(price, 2),
        is_veg=is_veg,
        quantity=max(0, quantity),
        is_available=is_available,
        image_url=image_url or "/uploads/food_default.jpg",
    )
    db.session.add(item)
    db.session.commit()
    return jsonify({"food": item.to_dict(), "message": "Food item added"}), 201


@restaurant_bp.route("/foods/<int:food_id>", methods=["PUT"])
@roles_required("restaurant_owner")
def update_food(food_id):
    rest = _get_owner_restaurant()
    if not rest:
        return jsonify({"error": "Restaurant profile not found"}), 404
    item = FoodItem.query.filter_by(id=food_id, restaurant_id=rest.id).first()
    if not item:
        return jsonify({"error": "Food item not found"}), 404

    if request.content_type and "multipart/form-data" in request.content_type:
        data = request.form
        image_file = request.files.get("image")
        if image_file and image_file.filename:
            try:
                item.image_url = save_uploaded_file(image_file)
            except ValueError as e:
                return jsonify({"error": str(e)}), 400
    else:
        data = request.get_json() or {}
        if data.get("image_url"):
            item.image_url = data["image_url"].strip()

    if "name" in data and data.get("name"):
        item.name = str(data.get("name")).strip()
    if "description" in data and data.get("description") is not None:
        item.description = str(data.get("description")).strip()
    if "price" in data and str(data.get("price")).strip() != "":
        try:
            price = float(data.get("price"))
            if price > 0:
                item.price = round(price, 2)
        except (ValueError, TypeError):
            return jsonify({"error": "Invalid price"}), 400
    if "quantity" in data and str(data.get("quantity")).strip() != "":
        try:
            item.quantity = max(0, int(data.get("quantity")))
        except (ValueError, TypeError):
            pass
    if "category_id" in data:
        cid = data.get("category_id")
        item.category_id = int(cid) if cid not in (None, "", "null") else None
    if "is_veg" in data:
        v = data.get("is_veg")
        item.is_veg = v if isinstance(v, bool) else str(v).lower() in ("true", "1", "yes")
    if "is_available" in data:
        v = data.get("is_available")
        item.is_available = v if isinstance(v, bool) else str(v).lower() in ("true", "1", "yes")

    db.session.commit()
    return jsonify({"food": item.to_dict(), "message": "Food item updated"}), 200


@restaurant_bp.route("/foods/<int:food_id>/toggle", methods=["PATCH"])
@roles_required("restaurant_owner")
def toggle_food(food_id):
    rest = _get_owner_restaurant()
    item = FoodItem.query.filter_by(id=food_id, restaurant_id=rest.id).first() if rest else None
    if not item:
        return jsonify({"error": "Food item not found"}), 404
    item.is_available = not item.is_available
    db.session.commit()
    return jsonify({"food": item.to_dict(), "message": "Availability toggled"}), 200


@restaurant_bp.route("/foods/<int:food_id>", methods=["DELETE"])
@roles_required("restaurant_owner")
def delete_food(food_id):
    rest = _get_owner_restaurant()
    item = FoodItem.query.filter_by(id=food_id, restaurant_id=rest.id).first() if rest else None
    if not item:
        return jsonify({"error": "Food item not found"}), 404
    db.session.delete(item)
    db.session.commit()
    return jsonify({"message": "Food item deleted"}), 200


@restaurant_bp.route("/orders", methods=["GET"])
@roles_required("restaurant_owner")
def get_orders():
    rest = _get_owner_restaurant()
    if not rest:
        return jsonify({"error": "Restaurant profile not found"}), 404
    status_filter = request.args.get("status")
    query = Order.query.filter_by(restaurant_id=rest.id)
    if status_filter == "active":
        query = query.filter(
            Order.status.in_(["placed", "accepted", "preparing", "ready_for_pickup", "assigned", "picked_up", "out_for_delivery"])
        )
    elif status_filter == "history":
        query = query.filter(Order.status.in_(["delivered", "cancelled", "rejected"]))
    elif status_filter:
        query = query.filter_by(status=status_filter)

    orders = query.order_by(Order.created_at.desc()).all()
    return jsonify({"orders": [o.to_dict() for o in orders]}), 200


@restaurant_bp.route("/orders/<int:order_id>/status", methods=["PATCH"])
@roles_required("restaurant_owner")
def update_order_status(order_id):
    rest = _get_owner_restaurant()
    if not rest:
        return jsonify({"error": "Restaurant profile not found"}), 404
    order = Order.query.filter_by(id=order_id, restaurant_id=rest.id).first()
    if not order:
        return jsonify({"error": "Order not found"}), 404

    data = request.get_json() or {}
    new_status = (data.get("status") or "").strip().lower()
    allowed_transitions = {
        "placed": ["accepted", "rejected"],
        "accepted": ["preparing", "ready_for_pickup"],
        "preparing": ["ready_for_pickup"],
    }

    if new_status not in allowed_transitions.get(order.status, []):
        return jsonify(
            {"error": f"Cannot transition order from '{order.status}' to '{new_status}'."}
        ), 400

    order.status = new_status
    if new_status == "rejected":
        order.cancellation_reason = data.get("reason", "Rejected by restaurant")
        if order.payment_method == "upi" and order.payment_status == "paid":
            order.payment_status = "refunded"
            if order.payment:
                order.payment.status = "refunded"
        # Restore food stock
        for oi in order.items:
            if oi.food_item_id:
                fi = FoodItem.query.get(oi.food_item_id)
                if fi:
                    fi.quantity += oi.quantity

    messages = {
        "accepted": f"Your order {order.order_number} was accepted by {rest.name}.",
        "rejected": f"Your order {order.order_number} was rejected by {rest.name}.",
        "preparing": f"{rest.name} is now preparing your order {order.order_number}.",
        "ready_for_pickup": f"Your order {order.order_number} is ready for pickup!",
    }
    create_notification(
        order.customer_id,
        f"Order {new_status.replace('_', ' ').title()}",
        messages[new_status],
        "order",
        order.id,
    )

    if new_status == "ready_for_pickup":
        # Notify all online delivery partners
        online_partners = DeliveryPartner.query.filter_by(is_online=True).all()
        for partner in online_partners:
            create_notification(
                partner.user_id,
                "New Delivery Request Available",
                f"Pickup from {rest.name} ({order.order_number}). Earn ₹{order.delivery_earning:.0f}!",
                "delivery",
                order.id,
            )

    db.session.commit()
    emit_order_update(order)
    return jsonify({"order": order.to_dict(), "message": f"Order marked as {new_status}"}), 200


@restaurant_bp.route("/analytics", methods=["GET"])
@roles_required("restaurant_owner")
def get_analytics():
    rest = _get_owner_restaurant()
    if not rest:
        return jsonify({"error": "Restaurant profile not found"}), 404

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    all_orders = Order.query.filter_by(restaurant_id=rest.id).all()
    valid_orders = [o for o in all_orders if o.status not in ("cancelled", "rejected")]
    delivered_orders = [o for o in all_orders if o.status == "delivered"]

    daily_sales = sum(o.subtotal for o in valid_orders if o.created_at and o.created_at >= today_start)
    monthly_sales = sum(o.subtotal for o in valid_orders if o.created_at and o.created_at >= month_start)
    total_sales = sum(o.subtotal for o in valid_orders)
    pending_count = sum(1 for o in all_orders if o.status == "placed")
    active_count = sum(
        1 for o in all_orders if o.status in ("placed", "accepted", "preparing", "ready_for_pickup", "assigned", "picked_up", "out_for_delivery")
    )

    # Last 7 days breakdown
    daily_breakdown = []
    for i in range(6, -1, -1):
        day = (today_start - timedelta(days=i))
        next_day = day + timedelta(days=1)
        day_total = sum(
            o.subtotal for o in valid_orders if o.created_at and day <= o.created_at < next_day
        )
        day_count = sum(
            1 for o in valid_orders if o.created_at and day <= o.created_at < next_day
        )
        daily_breakdown.append({
            "date": day.strftime("%d %b"),
            "sales": round(day_total, 2),
            "orders": day_count,
        })

    return jsonify({
        "analytics": {
            "daily_sales": round(daily_sales, 2),
            "monthly_sales": round(monthly_sales, 2),
            "total_sales": round(total_sales, 2),
            "total_orders": len(all_orders),
            "delivered_orders": len(delivered_orders),
            "pending_orders": pending_count,
            "active_orders": active_count,
            "total_menu_items": len(rest.food_items),
            "rating": round(rest.rating, 1),
            "total_reviews": rest.total_reviews,
            "daily_breakdown": daily_breakdown,
        }
    }), 200
