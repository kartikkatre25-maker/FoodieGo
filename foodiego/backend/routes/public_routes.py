from flask import Blueprint, request, jsonify
from sqlalchemy import or_
from models import Restaurant, FoodItem, Category, Coupon, Review

public_bp = Blueprint("public", __name__, url_prefix="/api")


@public_bp.route("/categories", methods=["GET"])
def list_categories():
    cats = Category.query.filter_by(is_active=True).order_by(Category.name.asc()).all()
    return jsonify({"categories": [c.to_dict() for c in cats]}), 200


@public_bp.route("/restaurants", methods=["GET"])
def list_restaurants():
    search = (request.args.get("search") or "").strip()
    cuisine = (request.args.get("cuisine") or "").strip()
    only_open = request.args.get("open") == "true"

    query = Restaurant.query.filter_by(is_approved=True)
    if search:
        like = f"%{search}%"
        subq = FoodItem.query.filter(
            or_(FoodItem.name.ilike(like), FoodItem.description.ilike(like))
        ).with_entities(FoodItem.restaurant_id)
        query = query.filter(
            or_(
                Restaurant.name.ilike(like),
                Restaurant.cuisine_type.ilike(like),
                Restaurant.description.ilike(like),
                Restaurant.id.in_(subq),
            )
        )
    if cuisine:
        query = query.filter(Restaurant.cuisine_type.ilike(f"%{cuisine}%"))
    if only_open:
        query = query.filter_by(is_open=True)

    restaurants = query.order_by(Restaurant.rating.desc(), Restaurant.name.asc()).all()
    return jsonify({"restaurants": [r.to_dict() for r in restaurants]}), 200


@public_bp.route("/restaurants/<int:restaurant_id>", methods=["GET"])
def get_restaurant(restaurant_id):
    restaurant = Restaurant.query.get_or_404(restaurant_id)
    if not restaurant.is_approved:
        return jsonify({"error": "Restaurant is not approved yet"}), 404
    reviews = (
        Review.query.filter_by(restaurant_id=restaurant_id)
        .order_by(Review.created_at.desc())
        .limit(20)
        .all()
    )
    data = restaurant.to_dict(include_items=True)
    data["reviews"] = [r.to_dict() for r in reviews]
    return jsonify({"restaurant": data}), 200


@public_bp.route("/foods", methods=["GET"])
def list_foods():
    search = (request.args.get("search") or "").strip()
    category_id = request.args.get("category_id", type=int)
    restaurant_id = request.args.get("restaurant_id", type=int)
    is_veg = request.args.get("is_veg")
    min_price = request.args.get("min_price", type=float)
    max_price = request.args.get("max_price", type=float)
    available_only = request.args.get("available_only") == "true"

    query = FoodItem.query.join(Restaurant).filter(Restaurant.is_approved.is_(True))

    if search:
        like = f"%{search}%"
        query = query.filter(
            or_(
                FoodItem.name.ilike(like),
                FoodItem.description.ilike(like),
                Restaurant.name.ilike(like),
            )
        )
    if category_id:
        query = query.filter(FoodItem.category_id == category_id)
    if restaurant_id:
        query = query.filter(FoodItem.restaurant_id == restaurant_id)
    if is_veg == "true":
        query = query.filter(FoodItem.is_veg.is_(True))
    elif is_veg == "false":
        query = query.filter(FoodItem.is_veg.is_(False))
    if min_price is not None:
        query = query.filter(FoodItem.price >= min_price)
    if max_price is not None:
        query = query.filter(FoodItem.price <= max_price)
    if available_only:
        query = query.filter(FoodItem.is_available.is_(True), FoodItem.quantity > 0)

    foods = query.order_by(FoodItem.rating.desc(), FoodItem.name.asc()).all()
    return jsonify({"foods": [f.to_dict() for f in foods]}), 200


@public_bp.route("/coupons/active", methods=["GET"])
def list_active_coupons():
    coupons = Coupon.query.filter_by(is_active=True).order_by(Coupon.min_order_amount.asc()).all()
    return jsonify({"coupons": [c.to_dict() for c in coupons]}), 200
