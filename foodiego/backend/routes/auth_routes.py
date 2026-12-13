from flask import Blueprint, request, jsonify, g
from database import db
from models import User, Restaurant, DeliveryPartner, Cart, Address, Notification
from middleware.auth import hash_password, verify_password, generate_token, token_required
from controllers.helpers import create_notification

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json() or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    phone = (data.get("phone") or "").strip()
    role = (data.get("role") or "customer").strip().lower()

    if role not in ("customer", "restaurant_owner", "delivery_partner"):
        return jsonify({"error": "Invalid role. Choose customer, restaurant_owner, or delivery_partner."}), 400
    if not name or not email or len(password) < 6:
        return jsonify({"error": "Name, valid email, and password (min 6 chars) are required."}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "An account with this email already exists."}), 409

    user = User(
        name=name,
        email=email,
        password_hash=hash_password(password),
        phone=phone,
        role=role,
    )
    db.session.add(user)
    db.session.flush()

    if role == "customer":
        cart = Cart(customer_id=user.id)
        db.session.add(cart)
        if data.get("address_line"):
            addr = Address(
                user_id=user.id,
                label=data.get("address_label", "Home"),
                address_line=data["address_line"].strip(),
                city=(data.get("city") or "Bengaluru").strip(),
                pincode=(data.get("pincode") or "560001").strip(),
                landmark=(data.get("landmark") or "").strip(),
                is_default=True,
            )
            db.session.add(addr)

    elif role == "restaurant_owner":
        restaurant_name = (data.get("restaurant_name") or f"{name}'s Kitchen").strip()
        address = (data.get("address") or "MG Road, City Center").strip()
        city = (data.get("city") or "Bengaluru").strip()
        cuisine_type = (data.get("cuisine_type") or "Multi-Cuisine").strip()
        restaurant = Restaurant(
            owner_id=user.id,
            name=restaurant_name,
            description=(data.get("description") or "Freshly prepared delicious food delivered fast.").strip(),
            cuisine_type=cuisine_type,
            address=address,
            city=city,
            phone=phone,
            is_approved=False,  # Admin approves restaurant registrations
            is_open=True,
            image_url="/uploads/rest_default.jpg",
        )
        db.session.add(restaurant)
        admins = User.query.filter_by(role="admin").all()
        for admin in admins:
            create_notification(
                admin.id,
                "New Restaurant Pending Approval",
                f"{restaurant_name} registered by {name} and awaits approval.",
                "system",
            )

    elif role == "delivery_partner":
        partner = DeliveryPartner(
            user_id=user.id,
            vehicle_type=(data.get("vehicle_type") or "Bike").strip(),
            vehicle_number=(data.get("vehicle_number") or "KA-01-XX-0000").strip(),
            license_number=(data.get("license_number") or "").strip(),
            is_online=False,
            is_available=True,
            current_location=(data.get("current_location") or "City Center").strip(),
        )
        db.session.add(partner)

    db.session.commit()
    token = generate_token(user)
    return jsonify({"token": token, "user": user.to_dict()}), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json() or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    expected_role = (data.get("role") or "").strip().lower()

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    user = User.query.filter_by(email=email).first()
    if not user or not verify_password(password, user.password_hash):
        return jsonify({"error": "Invalid email or password."}), 401
    if not user.is_active:
        return jsonify({"error": "This account has been deactivated. Contact admin."}), 403
    if expected_role and user.role != expected_role:
        return jsonify(
            {"error": f"This account is registered as '{user.role}'. Please use the correct login portal."}
        ), 403

    token = generate_token(user)
    return jsonify({"token": token, "user": user.to_dict()}), 200


@auth_bp.route("/me", methods=["GET"])
@token_required
def get_me():
    user = g.current_user
    data = user.to_dict()
    if user.role == "restaurant_owner" and user.restaurant:
        data["restaurant"] = user.restaurant.to_dict()
    if user.role == "delivery_partner" and user.delivery_partner:
        data["delivery_partner"] = user.delivery_partner.to_dict()
    return jsonify({"user": data}), 200


@auth_bp.route("/profile", methods=["PUT"])
@token_required
def update_profile():
    user = g.current_user
    data = request.get_json() or {}
    if data.get("name"):
        user.name = data["name"].strip()
    if data.get("phone") is not None:
        user.phone = data["phone"].strip()
    if data.get("new_password"):
        if len(data["new_password"]) < 6:
            return jsonify({"error": "New password must be at least 6 characters."}), 400
        if not data.get("current_password") or not verify_password(data["current_password"], user.password_hash):
            return jsonify({"error": "Current password is incorrect."}), 400
        user.password_hash = hash_password(data["new_password"])
    db.session.commit()
    return jsonify({"user": user.to_dict(), "message": "Profile updated successfully"}), 200


@auth_bp.route("/notifications", methods=["GET"])
@token_required
def get_notifications():
    notifs = (
        Notification.query.filter_by(user_id=g.current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(40)
        .all()
    )
    unread_count = sum(1 for n in notifs if not n.is_read)
    return jsonify({"notifications": [n.to_dict() for n in notifs], "unread_count": unread_count}), 200


@auth_bp.route("/notifications/read-all", methods=["POST"])
@token_required
def mark_notifications_read():
    Notification.query.filter_by(user_id=g.current_user.id, is_read=False).update({"is_read": True})
    db.session.commit()
    return jsonify({"message": "All notifications marked as read"}), 200
