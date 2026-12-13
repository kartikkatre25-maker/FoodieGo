from datetime import datetime, timezone
import json
from database import db


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


# 1. users
class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(180), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    phone = db.Column(db.String(20), nullable=False, default="")
    role = db.Column(
        db.String(30),
        nullable=False,
        default="customer",
        index=True,
    )  # customer | restaurant_owner | delivery_partner | admin
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    # Relationships
    restaurant = db.relationship("Restaurant", backref="owner", uselist=False, cascade="all, delete-orphan")
    delivery_partner = db.relationship("DeliveryPartner", backref="user", uselist=False, cascade="all, delete-orphan")
    addresses = db.relationship("Address", backref="user", cascade="all, delete-orphan")
    cart = db.relationship("Cart", backref="customer", uselist=False, cascade="all, delete-orphan")
    notifications = db.relationship("Notification", backref="user", cascade="all, delete-orphan")

    def to_dict(self):
        data = {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "phone": self.phone,
            "role": self.role,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
        if self.role == "restaurant_owner" and self.restaurant:
            data["restaurant_id"] = self.restaurant.id
            data["restaurant_name"] = self.restaurant.name
            data["restaurant_approved"] = self.restaurant.is_approved
        if self.role == "delivery_partner" and self.delivery_partner:
            data["delivery_partner_id"] = self.delivery_partner.id
            data["is_online"] = self.delivery_partner.is_online
        return data


# 2. restaurants
class Restaurant(db.Model):
    __tablename__ = "restaurants"

    id = db.Column(db.Integer, primary_key=True)
    owner_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    name = db.Column(db.String(150), nullable=False, index=True)
    description = db.Column(db.Text, default="")
    cuisine_type = db.Column(db.String(120), default="Multi-Cuisine")
    address = db.Column(db.String(255), nullable=False)
    city = db.Column(db.String(100), nullable=False, default="Bengaluru")
    phone = db.Column(db.String(20), default="")
    image_url = db.Column(db.String(300), default="")
    rating = db.Column(db.Float, nullable=False, default=4.0)
    total_reviews = db.Column(db.Integer, nullable=False, default=0)
    is_approved = db.Column(db.Boolean, nullable=False, default=False)
    is_open = db.Column(db.Boolean, nullable=False, default=True)
    delivery_time_mins = db.Column(db.Integer, nullable=False, default=30)
    min_order_amount = db.Column(db.Float, nullable=False, default=99.0)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    food_items = db.relationship("FoodItem", backref="restaurant", cascade="all, delete-orphan")
    orders = db.relationship("Order", backref="restaurant")
    reviews = db.relationship("Review", backref="restaurant")

    def to_dict(self, include_items=False):
        data = {
            "id": self.id,
            "owner_id": self.owner_id,
            "owner_name": self.owner.name if self.owner else None,
            "owner_email": self.owner.email if self.owner else None,
            "name": self.name,
            "description": self.description,
            "cuisine_type": self.cuisine_type,
            "address": self.address,
            "city": self.city,
            "phone": self.phone,
            "image_url": self.image_url,
            "rating": round(self.rating, 1),
            "total_reviews": self.total_reviews,
            "is_approved": self.is_approved,
            "is_open": self.is_open,
            "delivery_time_mins": self.delivery_time_mins,
            "min_order_amount": self.min_order_amount,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "item_count": len(self.food_items),
        }
        if include_items:
            data["food_items"] = [item.to_dict() for item in self.food_items]
        return data


# 3. delivery_partners
class DeliveryPartner(db.Model):
    __tablename__ = "delivery_partners"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    vehicle_type = db.Column(db.String(50), nullable=False, default="Bike")
    vehicle_number = db.Column(db.String(50), nullable=False, default="")
    license_number = db.Column(db.String(80), nullable=False, default="")
    is_online = db.Column(db.Boolean, nullable=False, default=False)
    is_available = db.Column(db.Boolean, nullable=False, default=True)
    current_location = db.Column(db.String(200), default="City Center")
    rating = db.Column(db.Float, nullable=False, default=4.5)
    total_deliveries = db.Column(db.Integer, nullable=False, default=0)
    total_earnings = db.Column(db.Float, nullable=False, default=0.0)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    orders = db.relationship("Order", backref="delivery_partner")
    reviews = db.relationship("Review", backref="delivery_partner")

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "name": self.user.name if self.user else None,
            "email": self.user.email if self.user else None,
            "phone": self.user.phone if self.user else None,
            "vehicle_type": self.vehicle_type,
            "vehicle_number": self.vehicle_number,
            "license_number": self.license_number,
            "is_online": self.is_online,
            "is_available": self.is_available,
            "current_location": self.current_location,
            "rating": round(self.rating, 1),
            "total_deliveries": self.total_deliveries,
            "total_earnings": round(self.total_earnings, 2),
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# 4. categories
class Category(db.Model):
    __tablename__ = "categories"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(80), unique=True, nullable=False)
    description = db.Column(db.String(255), default="")
    image_url = db.Column(db.String(300), default="")
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    food_items = db.relationship("FoodItem", backref="category")

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "image_url": self.image_url,
            "is_active": self.is_active,
            "item_count": len(self.food_items),
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# 5. food_items
class FoodItem(db.Model):
    __tablename__ = "food_items"

    id = db.Column(db.Integer, primary_key=True)
    restaurant_id = db.Column(db.Integer, db.ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False, index=True)
    category_id = db.Column(db.Integer, db.ForeignKey("categories.id", ondelete="SET NULL"), nullable=True, index=True)
    name = db.Column(db.String(150), nullable=False, index=True)
    description = db.Column(db.Text, default="")
    price = db.Column(db.Float, nullable=False)
    is_veg = db.Column(db.Boolean, nullable=False, default=True)
    quantity = db.Column(db.Integer, nullable=False, default=50)
    is_available = db.Column(db.Boolean, nullable=False, default=True)
    image_url = db.Column(db.String(300), default="")
    rating = db.Column(db.Float, nullable=False, default=4.2)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)
    updated_at = db.Column(db.DateTime, nullable=False, default=utcnow, onupdate=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "restaurant_id": self.restaurant_id,
            "restaurant_name": self.restaurant.name if self.restaurant else None,
            "restaurant_is_open": self.restaurant.is_open if self.restaurant else False,
            "category_id": self.category_id,
            "category_name": self.category.name if self.category else "Uncategorized",
            "name": self.name,
            "description": self.description,
            "price": round(self.price, 2),
            "is_veg": self.is_veg,
            "quantity": self.quantity,
            "is_available": self.is_available and self.quantity > 0,
            "raw_is_available": self.is_available,
            "image_url": self.image_url,
            "rating": round(self.rating, 1),
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


# 6. addresses
class Address(db.Model):
    __tablename__ = "addresses"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    label = db.Column(db.String(50), nullable=False, default="Home")
    address_line = db.Column(db.String(255), nullable=False)
    city = db.Column(db.String(100), nullable=False, default="Bengaluru")
    pincode = db.Column(db.String(20), nullable=False, default="560001")
    landmark = db.Column(db.String(150), default="")
    is_default = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    def format_full(self):
        parts = [self.address_line]
        if self.landmark:
            parts.append(f"Near {self.landmark}")
        parts.append(f"{self.city} - {self.pincode}")
        return ", ".join(parts)

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "label": self.label,
            "address_line": self.address_line,
            "city": self.city,
            "pincode": self.pincode,
            "landmark": self.landmark,
            "is_default": self.is_default,
            "full_address": self.format_full(),
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# 7. carts
class Cart(db.Model):
    __tablename__ = "carts"

    id = db.Column(db.Integer, primary_key=True)
    customer_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    restaurant_id = db.Column(db.Integer, db.ForeignKey("restaurants.id", ondelete="SET NULL"), nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)
    updated_at = db.Column(db.DateTime, nullable=False, default=utcnow, onupdate=utcnow)

    restaurant = db.relationship("Restaurant")
    items = db.relationship("CartItem", backref="cart", cascade="all, delete-orphan")


# 8. cart_items
class CartItem(db.Model):
    __tablename__ = "cart_items"
    __table_args__ = (db.UniqueConstraint("cart_id", "food_item_id", name="uq_cart_food_item"),)

    id = db.Column(db.Integer, primary_key=True)
    cart_id = db.Column(db.Integer, db.ForeignKey("carts.id", ondelete="CASCADE"), nullable=False, index=True)
    food_item_id = db.Column(db.Integer, db.ForeignKey("food_items.id", ondelete="CASCADE"), nullable=False)
    quantity = db.Column(db.Integer, nullable=False, default=1)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    food_item = db.relationship("FoodItem")

    def to_dict(self):
        unit_price = self.food_item.price if self.food_item else 0.0
        return {
            "id": self.id,
            "cart_id": self.cart_id,
            "food_item_id": self.food_item_id,
            "quantity": self.quantity,
            "unit_price": round(unit_price, 2),
            "subtotal": round(unit_price * self.quantity, 2),
            "food_item": self.food_item.to_dict() if self.food_item else None,
        }


# 9. coupons
class Coupon(db.Model):
    __tablename__ = "coupons"

    id = db.Column(db.Integer, primary_key=True)
    code = db.Column(db.String(40), unique=True, nullable=False, index=True)
    description = db.Column(db.String(255), default="")
    discount_type = db.Column(db.String(20), nullable=False, default="percentage")  # percentage | flat
    discount_value = db.Column(db.Float, nullable=False)
    min_order_amount = db.Column(db.Float, nullable=False, default=0.0)
    max_discount_amount = db.Column(db.Float, nullable=True)
    valid_from = db.Column(db.DateTime, nullable=True)
    valid_until = db.Column(db.DateTime, nullable=True)
    usage_limit = db.Column(db.Integer, nullable=True)
    used_count = db.Column(db.Integer, nullable=False, default=0)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "code": self.code,
            "description": self.description,
            "discount_type": self.discount_type,
            "discount_value": self.discount_value,
            "min_order_amount": self.min_order_amount,
            "max_discount_amount": self.max_discount_amount,
            "valid_from": self.valid_from.isoformat() if self.valid_from else None,
            "valid_until": self.valid_until.isoformat() if self.valid_until else None,
            "usage_limit": self.usage_limit,
            "used_count": self.used_count,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# 10. orders
class Order(db.Model):
    __tablename__ = "orders"

    id = db.Column(db.Integer, primary_key=True)
    order_number = db.Column(db.String(40), unique=True, nullable=False, index=True)
    customer_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    restaurant_id = db.Column(db.Integer, db.ForeignKey("restaurants.id", ondelete="SET NULL"), nullable=True, index=True)
    delivery_partner_id = db.Column(db.Integer, db.ForeignKey("delivery_partners.id", ondelete="SET NULL"), nullable=True, index=True)
    address_id = db.Column(db.Integer, db.ForeignKey("addresses.id", ondelete="SET NULL"), nullable=True)
    delivery_address_snapshot = db.Column(db.Text, nullable=False)
    delivery_instructions = db.Column(db.Text, default="")
    status = db.Column(db.String(30), nullable=False, default="placed", index=True)
    # placed -> accepted -> preparing -> ready_for_pickup -> assigned -> picked_up -> out_for_delivery -> delivered
    # or cancelled / rejected
    subtotal = db.Column(db.Float, nullable=False)
    delivery_charge = db.Column(db.Float, nullable=False, default=0.0)
    tax_amount = db.Column(db.Float, nullable=False, default=0.0)
    discount_amount = db.Column(db.Float, nullable=False, default=0.0)
    total_amount = db.Column(db.Float, nullable=False)
    coupon_code = db.Column(db.String(40), nullable=True)
    payment_method = db.Column(db.String(20), nullable=False, default="cod")  # cod | upi
    payment_status = db.Column(db.String(20), nullable=False, default="pending")  # pending | paid | refunded | failed
    delivery_earning = db.Column(db.Float, nullable=False, default=0.0)
    cancellation_reason = db.Column(db.Text, nullable=True)
    rejected_partner_ids = db.Column(db.Text, nullable=False, default="[]")
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow, index=True)
    updated_at = db.Column(db.DateTime, nullable=False, default=utcnow, onupdate=utcnow)
    delivered_at = db.Column(db.DateTime, nullable=True)

    customer = db.relationship("User", foreign_keys=[customer_id])
    items = db.relationship("OrderItem", backref="order", cascade="all, delete-orphan")
    payment = db.relationship("Payment", backref="order", uselist=False, cascade="all, delete-orphan")
    review = db.relationship("Review", backref="order", uselist=False, cascade="all, delete-orphan")

    def get_rejected_partners(self):
        try:
            return json.loads(self.rejected_partner_ids or "[]")
        except Exception:
            return []

    def add_rejected_partner(self, partner_id):
        ids = self.get_rejected_partners()
        if partner_id not in ids:
            ids.append(partner_id)
            self.rejected_partner_ids = json.dumps(ids)

    def to_dict(self):
        return {
            "id": self.id,
            "order_number": self.order_number,
            "customer_id": self.customer_id,
            "customer_name": self.customer.name if self.customer else None,
            "customer_phone": self.customer.phone if self.customer else None,
            "restaurant_id": self.restaurant_id,
            "restaurant_name": self.restaurant.name if self.restaurant else None,
            "restaurant_address": self.restaurant.address if self.restaurant else None,
            "restaurant_city": self.restaurant.city if self.restaurant else None,
            "restaurant_phone": self.restaurant.phone if self.restaurant else None,
            "restaurant_image": self.restaurant.image_url if self.restaurant else None,
            "delivery_partner_id": self.delivery_partner_id,
            "delivery_partner": {
                "id": self.delivery_partner.id,
                "name": self.delivery_partner.user.name if self.delivery_partner.user else None,
                "phone": self.delivery_partner.user.phone if self.delivery_partner.user else None,
                "vehicle_type": self.delivery_partner.vehicle_type,
                "vehicle_number": self.delivery_partner.vehicle_number,
                "rating": round(self.delivery_partner.rating, 1),
            }
            if self.delivery_partner
            else None,
            "address_id": self.address_id,
            "delivery_address": self.delivery_address_snapshot,
            "delivery_instructions": self.delivery_instructions,
            "status": self.status,
            "subtotal": round(self.subtotal, 2),
            "delivery_charge": round(self.delivery_charge, 2),
            "tax_amount": round(self.tax_amount, 2),
            "discount_amount": round(self.discount_amount, 2),
            "total_amount": round(self.total_amount, 2),
            "coupon_code": self.coupon_code,
            "payment_method": self.payment_method,
            "payment_status": self.payment_status,
            "delivery_earning": round(self.delivery_earning, 2),
            "cancellation_reason": self.cancellation_reason,
            "items": [item.to_dict() for item in self.items],
            "payment": self.payment.to_dict() if self.payment else None,
            "has_review": self.review is not None,
            "review": self.review.to_dict() if self.review else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
            "delivered_at": self.delivered_at.isoformat() if self.delivered_at else None,
        }


# 11. order_items
class OrderItem(db.Model):
    __tablename__ = "order_items"

    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    food_item_id = db.Column(db.Integer, db.ForeignKey("food_items.id", ondelete="SET NULL"), nullable=True)
    food_name = db.Column(db.String(150), nullable=False)
    price = db.Column(db.Float, nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    subtotal = db.Column(db.Float, nullable=False)
    is_veg = db.Column(db.Boolean, nullable=False, default=True)

    def to_dict(self):
        return {
            "id": self.id,
            "order_id": self.order_id,
            "food_item_id": self.food_item_id,
            "food_name": self.food_name,
            "price": round(self.price, 2),
            "quantity": self.quantity,
            "subtotal": round(self.subtotal, 2),
            "is_veg": self.is_veg,
        }


# 12. payments
class Payment(db.Model):
    __tablename__ = "payments"

    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, unique=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    payment_method = db.Column(db.String(20), nullable=False)  # cod | upi
    amount = db.Column(db.Float, nullable=False)
    status = db.Column(db.String(20), nullable=False, default="pending")  # pending | paid | refunded | failed
    transaction_id = db.Column(db.String(100), nullable=True)
    upi_id = db.Column(db.String(120), nullable=True)
    paid_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "order_id": self.order_id,
            "user_id": self.user_id,
            "payment_method": self.payment_method,
            "amount": round(self.amount, 2),
            "status": self.status,
            "transaction_id": self.transaction_id,
            "upi_id": self.upi_id,
            "paid_at": self.paid_at.isoformat() if self.paid_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# 13. reviews
class Review(db.Model):
    __tablename__ = "reviews"

    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer, db.ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, unique=True)
    customer_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    restaurant_id = db.Column(db.Integer, db.ForeignKey("restaurants.id", ondelete="SET NULL"), nullable=True)
    delivery_partner_id = db.Column(db.Integer, db.ForeignKey("delivery_partners.id", ondelete="SET NULL"), nullable=True)
    restaurant_rating = db.Column(db.Integer, nullable=True)
    delivery_rating = db.Column(db.Integer, nullable=True)
    comment = db.Column(db.Text, default="")
    complaint_flag = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    customer = db.relationship("User", foreign_keys=[customer_id])

    def to_dict(self):
        return {
            "id": self.id,
            "order_id": self.order_id,
            "customer_id": self.customer_id,
            "customer_name": self.customer.name if self.customer else None,
            "restaurant_id": self.restaurant_id,
            "restaurant_name": self.restaurant.name if self.restaurant else None,
            "delivery_partner_id": self.delivery_partner_id,
            "delivery_partner_name": self.delivery_partner.user.name
            if (self.delivery_partner and self.delivery_partner.user)
            else None,
            "restaurant_rating": self.restaurant_rating,
            "delivery_rating": self.delivery_rating,
            "comment": self.comment,
            "complaint_flag": self.complaint_flag,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# 14. notifications
class Notification(db.Model):
    __tablename__ = "notifications"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = db.Column(db.String(150), nullable=False)
    message = db.Column(db.Text, nullable=False)
    type = db.Column(db.String(40), nullable=False, default="order")  # order | delivery | system | promo
    order_id = db.Column(db.Integer, nullable=True)
    is_read = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "title": self.title,
            "message": self.message,
            "type": self.type,
            "order_id": self.order_id,
            "is_read": self.is_read,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
