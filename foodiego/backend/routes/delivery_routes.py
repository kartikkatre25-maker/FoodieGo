from datetime import datetime, timedelta, timezone
from flask import Blueprint, request, jsonify, g
from sqlalchemy import update
from database import db
from models import DeliveryPartner, Order
from middleware.auth import roles_required
from controllers.helpers import create_notification, emit_order_update, emit_event

delivery_bp = Blueprint("delivery", __name__, url_prefix="/api/delivery")


def _get_partner():
    return DeliveryPartner.query.filter_by(user_id=g.current_user.id).first()


@delivery_bp.route("/profile", methods=["GET"])
@roles_required("delivery_partner")
def get_profile():
    partner = _get_partner()
    if not partner:
        return jsonify({"error": "Delivery partner profile not found"}), 404
    return jsonify({"partner": partner.to_dict()}), 200


@delivery_bp.route("/profile", methods=["PUT"])
@roles_required("delivery_partner")
def update_profile():
    partner = _get_partner()
    if not partner:
        return jsonify({"error": "Delivery partner profile not found"}), 404
    data = request.get_json() or {}
    for field in ("vehicle_type", "vehicle_number", "license_number", "current_location"):
        if field in data and data.get(field) is not None:
            setattr(partner, field, str(data.get(field)).strip())
    if "phone" in data and g.current_user:
        g.current_user.phone = str(data["phone"]).strip()
    if "name" in data and data.get("name"):
        g.current_user.name = str(data["name"]).strip()
    db.session.commit()
    return jsonify({"partner": partner.to_dict(), "message": "Profile updated"}), 200


@delivery_bp.route("/availability", methods=["PATCH"])
@roles_required("delivery_partner")
def toggle_availability():
    partner = _get_partner()
    if not partner:
        return jsonify({"error": "Delivery partner profile not found"}), 404
    data = request.get_json() or {}
    if "is_online" in data:
        partner.is_online = bool(data["is_online"])
    else:
        partner.is_online = not partner.is_online
    partner.is_available = partner.is_online
    db.session.commit()
    return jsonify({"partner": partner.to_dict(), "message": f"You are now {'Online' if partner.is_online else 'Offline'}"}), 200


@delivery_bp.route("/requests", methods=["GET"])
@roles_required("delivery_partner")
def get_available_requests():
    partner = _get_partner()
    if not partner:
        return jsonify({"error": "Delivery partner profile not found"}), 404

    orders = (
        Order.query.filter(
            Order.status == "ready_for_pickup",
            Order.delivery_partner_id.is_(None),
        )
        .order_by(Order.created_at.desc())
        .all()
    )
    # Exclude orders already rejected by this partner
    visible = [o.to_dict() for o in orders if partner.id not in o.get_rejected_partners()]
    return jsonify({"requests": visible, "is_online": partner.is_online}), 200


@delivery_bp.route("/orders/<int:order_id>/accept", methods=["POST"])
@roles_required("delivery_partner")
def accept_delivery(order_id):
    partner = _get_partner()
    if not partner:
        return jsonify({"error": "Delivery partner profile not found"}), 404
    if not partner.is_online:
        return jsonify({"error": "Please go Online before accepting delivery requests."}), 400

    # Atomic conditional UPDATE prevents multiple delivery partners from accepting the same order
    stmt = (
        update(Order)
        .where(
            Order.id == order_id,
            Order.status == "ready_for_pickup",
            Order.delivery_partner_id.is_(None),
        )
        .values(
            delivery_partner_id=partner.id,
            status="assigned",
            updated_at=datetime.now(timezone.utc).replace(tzinfo=None),
        )
    )
    result = db.session.execute(stmt)
    if result.rowcount == 0:
        db.session.rollback()
        return jsonify(
            {"error": "This order has already been accepted by another delivery partner or is no longer available."}
        ), 409

    db.session.commit()
    order = Order.query.get(order_id)

    create_notification(
        order.customer_id,
        "Delivery Partner Assigned",
        f"{g.current_user.name} accepted your order {order.order_number} and is heading to the restaurant.",
        "delivery",
        order.id,
    )
    if order.restaurant:
        create_notification(
            order.restaurant.owner_id,
            "Delivery Partner Assigned",
            f"{g.current_user.name} ({partner.vehicle_number}) will pick up {order.order_number}.",
            "delivery",
            order.id,
        )
    db.session.commit()

    emit_event("delivery_request_taken", {"order_id": order.id, "partner_id": partner.id}, room="delivery_partners")
    emit_order_update(order)
    return jsonify({"order": order.to_dict(), "message": "Delivery accepted!"}), 200


@delivery_bp.route("/orders/<int:order_id>/reject", methods=["POST"])
@roles_required("delivery_partner")
def reject_delivery(order_id):
    partner = _get_partner()
    order = Order.query.get(order_id)
    if not order:
        return jsonify({"error": "Order not found"}), 404
    if order.delivery_partner_id == partner.id:
        return jsonify({"error": "You have already accepted this order."}), 400
    order.add_rejected_partner(partner.id)
    db.session.commit()
    return jsonify({"message": "Delivery request declined"}), 200


@delivery_bp.route("/orders", methods=["GET"])
@roles_required("delivery_partner")
def get_my_orders():
    partner = _get_partner()
    if not partner:
        return jsonify({"error": "Delivery partner profile not found"}), 404
    status_filter = request.args.get("status")
    query = Order.query.filter_by(delivery_partner_id=partner.id)
    if status_filter == "active":
        query = query.filter(Order.status.in_(["assigned", "picked_up", "out_for_delivery"]))
    elif status_filter == "history":
        query = query.filter(Order.status == "delivered")
    orders = query.order_by(Order.updated_at.desc()).all()
    return jsonify({"orders": [o.to_dict() for o in orders]}), 200


@delivery_bp.route("/orders/<int:order_id>/status", methods=["PATCH"])
@roles_required("delivery_partner")
def update_delivery_status(order_id):
    partner = _get_partner()
    order = Order.query.filter_by(id=order_id, delivery_partner_id=partner.id).first() if partner else None
    if not order:
        return jsonify({"error": "Order not found or not assigned to you"}), 404

    data = request.get_json() or {}
    new_status = (data.get("status") or "").strip().lower()
    allowed_transitions = {
        "assigned": ["picked_up"],
        "picked_up": ["out_for_delivery", "delivered"],
        "out_for_delivery": ["delivered"],
    }
    if new_status not in allowed_transitions.get(order.status, []):
        return jsonify(
            {"error": f"Cannot transition delivery from '{order.status}' to '{new_status}'."}
        ), 400

    order.status = new_status
    if new_status == "delivered":
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        order.delivered_at = now
        if order.payment_method == "cod":
            order.payment_status = "paid"
            if order.payment:
                order.payment.status = "paid"
                order.payment.paid_at = now
        partner.total_deliveries += 1
        partner.total_earnings = round(partner.total_earnings + order.delivery_earning, 2)

    messages = {
        "picked_up": f"Your order {order.order_number} has been picked up by {g.current_user.name}.",
        "out_for_delivery": f"Your order {order.order_number} is out for delivery! Arriving soon.",
        "delivered": f"Your order {order.order_number} has been delivered! Enjoy your meal.",
    }
    create_notification(
        order.customer_id,
        f"Order {new_status.replace('_', ' ').title()}",
        messages[new_status],
        "delivery",
        order.id,
    )
    if order.restaurant and new_status == "delivered":
        create_notification(
            order.restaurant.owner_id,
            "Order Delivered",
            f"Order {order.order_number} was delivered to the customer.",
            "delivery",
            order.id,
        )

    db.session.commit()
    emit_order_update(order)
    return jsonify({"order": order.to_dict(), "message": f"Order marked as {new_status}"}), 200


@delivery_bp.route("/earnings", methods=["GET"])
@roles_required("delivery_partner")
def get_earnings():
    partner = _get_partner()
    if not partner:
        return jsonify({"error": "Delivery partner profile not found"}), 404

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week_start = today_start - timedelta(days=7)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    delivered = Order.query.filter_by(delivery_partner_id=partner.id, status="delivered").all()
    daily = sum(o.delivery_earning for o in delivered if (o.delivered_at or o.updated_at) >= today_start)
    weekly = sum(o.delivery_earning for o in delivered if (o.delivered_at or o.updated_at) >= week_start)
    monthly = sum(o.delivery_earning for o in delivered if (o.delivered_at or o.updated_at) >= month_start)
    total = sum(o.delivery_earning for o in delivered)

    return jsonify({
        "earnings": {
            "daily": round(daily, 2),
            "weekly": round(weekly, 2),
            "monthly": round(monthly, 2),
            "total": round(max(total, partner.total_earnings), 2),
            "total_deliveries": len(delivered),
            "rating": round(partner.rating, 1),
        }
    }), 200
