from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from database import db
from models import User, Restaurant, DeliveryPartner, Order, Category, Coupon, Review, FoodItem
from middleware.auth import roles_required
from controllers.helpers import create_notification

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


@admin_bp.route("/stats", methods=["GET"])
@roles_required("admin")
def get_stats():
    total_users = User.query.count()
    customers = User.query.filter_by(role="customer").count()
    restaurants = Restaurant.query.count()
    pending_restaurants = Restaurant.query.filter_by(is_approved=False).count()
    partners = DeliveryPartner.query.count()
    online_partners = DeliveryPartner.query.filter_by(is_online=True).count()
    orders = Order.query.all()
    valid_orders = [o for o in orders if o.status not in ("cancelled", "rejected")]
    total_sales = sum(o.total_amount for o in valid_orders)
    delivered_count = sum(1 for o in orders if o.status == "delivered")
    active_orders = sum(
        1
        for o in orders
        if o.status in ("placed", "accepted", "preparing", "ready_for_pickup", "assigned", "picked_up", "out_for_delivery")
    )
    food_items = FoodItem.query.count()
    complaints = Review.query.filter_by(complaint_flag=True).count()

    return jsonify({
        "stats": {
            "total_users": total_users,
            "customers": customers,
            "restaurants": restaurants,
            "pending_restaurants": pending_restaurants,
            "delivery_partners": partners,
            "online_partners": online_partners,
            "total_orders": len(orders),
            "delivered_orders": delivered_count,
            "active_orders": active_orders,
            "total_sales": round(total_sales, 2),
            "total_food_items": food_items,
            "complaints": complaints,
        }
    }), 200


@admin_bp.route("/users", methods=["GET"])
@roles_required("admin")
def list_users():
    role = request.args.get("role")
    query = User.query
    if role:
        query = query.filter_by(role=role)
    users = query.order_by(User.created_at.desc()).all()
    return jsonify({"users": [u.to_dict() for u in users]}), 200


@admin_bp.route("/users/<int:user_id>/toggle", methods=["PATCH"])
@roles_required("admin")
def toggle_user_status(user_id):
    user = User.query.get_or_404(user_id)
    if user.role == "admin":
        return jsonify({"error": "Cannot deactivate admin accounts."}), 400
    user.is_active = not user.is_active
    db.session.commit()
    return jsonify({"user": user.to_dict(), "message": "User status updated"}), 200


@admin_bp.route("/restaurants", methods=["GET"])
@roles_required("admin")
def list_restaurants():
    restaurants = Restaurant.query.order_by(Restaurant.is_approved.asc(), Restaurant.created_at.desc()).all()
    return jsonify({"restaurants": [r.to_dict() for r in restaurants]}), 200


@admin_bp.route("/restaurants/<int:restaurant_id>/approve", methods=["PATCH"])
@roles_required("admin")
def approve_restaurant(restaurant_id):
    rest = Restaurant.query.get_or_404(restaurant_id)
    data = request.get_json() or {}
    approve = bool(data.get("is_approved", True))
    rest.is_approved = approve
    create_notification(
        rest.owner_id,
        "Restaurant Approved!" if approve else "Restaurant Approval Revoked",
        f"{rest.name} has been {'approved and is now live on FoodieGo' if approve else 'suspended by admin'}.",
        "system",
    )
    db.session.commit()
    return jsonify({"restaurant": rest.to_dict(), "message": "Restaurant approval updated"}), 200


@admin_bp.route("/delivery-partners", methods=["GET"])
@roles_required("admin")
def list_partners():
    partners = DeliveryPartner.query.order_by(DeliveryPartner.created_at.desc()).all()
    return jsonify({"partners": [p.to_dict() for p in partners]}), 200


@admin_bp.route("/orders", methods=["GET"])
@roles_required("admin")
def list_orders():
    status = request.args.get("status")
    query = Order.query
    if status:
        query = query.filter_by(status=status)
    orders = query.order_by(Order.created_at.desc()).all()
    return jsonify({"orders": [o.to_dict() for o in orders]}), 200


@admin_bp.route("/categories", methods=["GET"])
@roles_required("admin")
def list_categories():
    cats = Category.query.order_by(Category.name.asc()).all()
    return jsonify({"categories": [c.to_dict() for c in cats]}), 200


@admin_bp.route("/categories", methods=["POST"])
@roles_required("admin")
def create_category():
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    if not name:
        return jsonify({"error": "Category name is required"}), 400
    if Category.query.filter(db.func.lower(Category.name) == name.lower()).first():
        return jsonify({"error": "Category already exists"}), 409
    cat = Category(
        name=name,
        description=(data.get("description") or "").strip(),
        image_url=(data.get("image_url") or "").strip(),
        is_active=True,
    )
    db.session.add(cat)
    db.session.commit()
    return jsonify({"category": cat.to_dict(), "message": "Category created"}), 201


@admin_bp.route("/categories/<int:cat_id>", methods=["PUT"])
@roles_required("admin")
def update_category(cat_id):
    cat = Category.query.get_or_404(cat_id)
    data = request.get_json() or {}
    if data.get("name"):
        cat.name = data["name"].strip()
    if "description" in data:
        cat.description = (data.get("description") or "").strip()
    if "is_active" in data:
        cat.is_active = bool(data["is_active"])
    db.session.commit()
    return jsonify({"category": cat.to_dict(), "message": "Category updated"}), 200


@admin_bp.route("/categories/<int:cat_id>", methods=["DELETE"])
@roles_required("admin")
def delete_category(cat_id):
    cat = Category.query.get_or_404(cat_id)
    db.session.delete(cat)
    db.session.commit()
    return jsonify({"message": "Category deleted"}), 200


@admin_bp.route("/coupons", methods=["GET"])
@roles_required("admin")
def list_coupons():
    coupons = Coupon.query.order_by(Coupon.created_at.desc()).all()
    return jsonify({"coupons": [c.to_dict() for c in coupons]}), 200


@admin_bp.route("/coupons", methods=["POST"])
@roles_required("admin")
def create_coupon():
    data = request.get_json() or {}
    code = (data.get("code") or "").strip().upper()
    if not code:
        return jsonify({"error": "Coupon code is required"}), 400
    if Coupon.query.filter_by(code=code).first():
        return jsonify({"error": "Coupon code already exists"}), 409

    discount_type = data.get("discount_type", "percentage")
    if discount_type not in ("percentage", "flat"):
        return jsonify({"error": "Invalid discount type"}), 400

    valid_until = None
    if data.get("valid_until"):
        try:
            valid_until = datetime.fromisoformat(data["valid_until"].replace("Z", ""))
        except Exception:
            valid_until = None

    coupon = Coupon(
        code=code,
        description=(data.get("description") or "").strip(),
        discount_type=discount_type,
        discount_value=float(data.get("discount_value", 10)),
        min_order_amount=float(data.get("min_order_amount", 0)),
        max_discount_amount=float(data["max_discount_amount"]) if data.get("max_discount_amount") else None,
        usage_limit=int(data["usage_limit"]) if data.get("usage_limit") else None,
        valid_until=valid_until,
        is_active=bool(data.get("is_active", True)),
    )
    db.session.add(coupon)
    db.session.commit()
    return jsonify({"coupon": coupon.to_dict(), "message": "Coupon created"}), 201


@admin_bp.route("/coupons/<int:coupon_id>/toggle", methods=["PATCH"])
@roles_required("admin")
def toggle_coupon(coupon_id):
    coupon = Coupon.query.get_or_404(coupon_id)
    coupon.is_active = not coupon.is_active
    db.session.commit()
    return jsonify({"coupon": coupon.to_dict(), "message": "Coupon status toggled"}), 200


@admin_bp.route("/coupons/<int:coupon_id>", methods=["DELETE"])
@roles_required("admin")
def delete_coupon(coupon_id):
    coupon = Coupon.query.get_or_404(coupon_id)
    db.session.delete(coupon)
    db.session.commit()
    return jsonify({"message": "Coupon deleted"}), 200


@admin_bp.route("/reviews", methods=["GET"])
@roles_required("admin")
def list_reviews():
    reviews = Review.query.order_by(Review.complaint_flag.desc(), Review.created_at.desc()).all()
    return jsonify({"reviews": [r.to_dict() for r in reviews]}), 200
