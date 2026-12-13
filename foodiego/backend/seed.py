"""
FoodieGo Local SQLite Seed Script
---------------------------------
Creates backend/foodiego.db, generates local food/restaurant images in backend/uploads/,
and populates realistic initial data:
  - 1 Admin
  - 10 Restaurant Owners & 10 Restaurants
  - 5 Delivery Partners
  - 10 Customers (with addresses & carts)
  - 10 Food Categories
  - 55+ Food Items
  - 5 Coupons
  - Sample Orders, Payments, Reviews, and Notifications

Run:
  cd backend
  python seed.py
"""
import os
import math
import uuid
from datetime import datetime, timedelta, timezone
from PIL import Image, ImageDraw, ImageFont

from app import app
from database import db
from models import (
    User,
    Restaurant,
    DeliveryPartner,
    Category,
    FoodItem,
    Address,
    Cart,
    Coupon,
    Order,
    OrderItem,
    Payment,
    Review,
    Notification,
)
from middleware.auth import hash_password

UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "uploads")


def _load_font(size):
    candidates = [
        "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/segoeuib.ttf",
        "C:/Windows/Fonts/arialbd.ttf",
        "C:/Windows/Fonts/arial.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    return ImageFont.load_default()


def generate_card_image(filename, title, subtitle, bg_start, bg_end, accent="#FFFFFF", badge=None):
    """Create a sleek gradient local image card stored inside backend/uploads/."""
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    path = os.path.join(UPLOAD_DIR, filename)
    w, h = 640, 420
    img = Image.new("RGB", (w, h), bg_start)
    draw = ImageDraw.Draw(img)

    # Smooth diagonal-ish gradient
    r1, g1, b1 = tuple(int(bg_start.lstrip("#")[i:i+2], 16) for i in (0, 2, 4))
    r2, g2, b2 = tuple(int(bg_end.lstrip("#")[i:i+2], 16) for i in (0, 2, 4))
    for y in range(h):
        t = y / max(h - 1, 1)
        r = int(r1 + (r2 - r1) * t)
        g = int(g1 + (g2 - g1) * t)
        b = int(b1 + (b2 - b1) * t)
        draw.line([(0, y), (w, y)], fill=(r, g, b))

    # Decorative geometric plate / bokeh circles
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    od.ellipse([w - 230, -90, w + 90, 230], fill=(255, 255, 255, 34))
    od.ellipse([w - 170, 30, w + 30, 230], fill=(255, 255, 255, 24))
    od.ellipse([-100, h - 190, 170, h + 80], fill=(255, 255, 255, 22))
    od.ellipse([w // 2 - 120, h // 2 - 120, w // 2 + 120, h // 2 + 120], outline=(255, 255, 255, 45), width=4)
    img = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")
    draw = ImageDraw.Draw(img)

    # Center plate emblem
    cx, cy = w // 2, 165
    draw.ellipse([cx - 64, cy - 64, cx + 64, cy + 64], fill="#FFFFFF")
    draw.ellipse([cx - 52, cy - 52, cx + 52, cy + 52], outline=bg_start, width=3)
    # Initials inside plate
    initials = "".join([part[0].upper() for part in title.split()[:2]]) or "FG"
    f_init = _load_font(40)
    bbox = draw.textbbox((0, 0), initials, font=f_init)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.text((cx - tw / 2, cy - th / 2 - 4), initials, fill=bg_start, font=f_init)

    if badge:
        f_badge = _load_font(16)
        b_col = "#16A34A" if badge == "VEG" else "#DC2626" if badge == "NON-VEG" else "#0F172A"
        draw.rounded_rectangle([24, 24, 122, 58], radius=16, fill="#FFFFFF")
        draw.ellipse([36, 35, 48, 47], fill=b_col)
        draw.text((56, 32), badge, fill="#0F172A", font=f_badge)

    # Title & subtitle bar
    f_title = _load_font(30)
    f_sub = _load_font(19)
    display_title = title if len(title) <= 28 else title[:26] + "..."
    display_sub = subtitle if len(subtitle) <= 40 else subtitle[:38] + "..."
    tb = draw.textbbox((0, 0), display_title, font=f_title)
    sb = draw.textbbox((0, 0), display_sub, font=f_sub)
    draw.text((w / 2 - (tb[2] - tb[0]) / 2, 265), display_title, fill=accent, font=f_title)
    draw.text((w / 2 - (sb[2] - sb[0]) / 2, 312), display_sub, fill="#FFF7ED", font=f_sub)

    # Brand watermark
    f_wm = _load_font(15)
    draw.text((w - 110, h - 34), "FoodieGo", fill="#FFFFFF", font=f_wm)

    img.save(path, format="JPEG", quality=88)
    return f"/uploads/{filename}"


PALETTES = [
    ("#EA580C", "#9A3412"),
    ("#F97316", "#C2410C"),
    ("#D97706", "#92400E"),
    ("#E11D48", "#881337"),
    ("#059669", "#065F46"),
    ("#2563EB", "#1E3A8A"),
    ("#7C3AED", "#4C1D95"),
    ("#0D9488", "#115E59"),
    ("#DC2626", "#7F1D1D"),
    ("#CA8A04", "#713F12"),
]


def seed_database(reset=True):
    with app.app_context():
        if reset:
            db.drop_all()
        db.create_all()

        if User.query.first() is not None and not reset:
            print("Database already seeded. Use seed_database(reset=True) to rebuild.")
            return

        print("Generating local placeholder images in backend/uploads/...")
        generate_card_image("rest_default.jpg", "FoodieGo Partner", "Fresh Local Kitchen", "#F97316", "#9A3412")
        generate_card_image("food_default.jpg", "Signature Dish", "Freshly Prepared", "#EA580C", "#7C2D12")

        # 1. Admin
        admin = User(
            name="FoodieGo Admin",
            email="admin@foodiego.com",
            password_hash=hash_password("admin123"),
            phone="9876543210",
            role="admin",
        )
        db.session.add(admin)

        # 2. Categories (10)
        cat_specs = [
            ("Biryani", "Fragrant layered basmati rice & spices"),
            ("Pizza", "Stone-baked cheesy pizzas & flatbreads"),
            ("Burgers", "Juicy gourmet burgers & crispy sides"),
            ("North Indian", "Rich curries, tandoor & buttery naans"),
            ("South Indian", "Crispy dosas, fluffy idlis & chutneys"),
            ("Chinese", "Wok-tossed noodles, rice & starters"),
            ("Healthy Bowls", "Fresh salads, protein bowls & wraps"),
            ("Desserts", "Decadent cakes, brownies & sweets"),
            ("Beverages", "Shakes, iced teas & fresh juices"),
            ("Street Food", "Classic chaats, rolls & quick bites"),
        ]
        categories = {}
        for idx, (cname, cdesc) in enumerate(cat_specs):
            c1, c2 = PALETTES[idx % len(PALETTES)]
            img_url = generate_card_image(f"cat_{idx+1}.jpg", cname, cdesc, c1, c2)
            cat = Category(name=cname, description=cdesc, image_url=img_url, is_active=True)
            db.session.add(cat)
            db.session.flush()
            categories[cname] = cat

        # 3. Restaurants (10) & Restaurant Owners (10)
        rest_specs = [
            ("Spice Route Kitchen", "North Indian, Biryani", "12 Indiranagar 100ft Rd", "Bengaluru", "9845001001", 4.6, 28, "Authentic Mughlai & Punjabi flavours cooked slow in brass handis."),
            ("Crust & Crumb Pizzeria", "Pizza, Italian", "45 Koramangala 5th Block", "Bengaluru", "9845001002", 4.5, 25, "Hand-tossed sourdough pizzas fired to perfection."),
            ("BurgerCraft Studio", "Burgers, Fast Food", "88 Church Street", "Bengaluru", "9845001003", 4.4, 22, "Smashed patties, brioche buns & signature house sauces."),
            ("Dosa Darbar", "South Indian", "23 Jayanagar 4th Block", "Bengaluru", "9845001004", 4.7, 20, "Traditional filter coffee, crisp ghee roast dosas & soft idlis."),
            ("Wok & Roll Express", "Chinese, Asian", "19 HSR Layout Sector 2", "Bengaluru", "9845001005", 4.3, 30, "Bold Schezwan & Hakka street-style Chinese wok specials."),
            ("GreenBowl Organics", "Healthy Bowls, Salads", "7 Whitefield Main Rd", "Bengaluru", "9845001006", 4.6, 24, "Farm-fresh macro-balanced bowls & cold-pressed juices."),
            ("SugarRush Bakery", "Desserts, Beverages", "34 Lavelle Road", "Bengaluru", "9845001007", 4.8, 20, "Artisanal cakes, molten lava brownies & thick milkshakes."),
            ("Royal Dum House", "Biryani, Mughlai", "56 MG Road", "Bengaluru", "9845001008", 4.7, 32, "Slow-cooked Hyderabadi dum biryani sealed with saffron."),
            ("Chaat Junction", "Street Food, Snacks", "14 Malleshwaram 8th Cross", "Bengaluru", "9845001009", 4.4, 18, "Tangy Mumbai chaats, kathi rolls & sizzling samosas."),
            ("Coastal Flame Grill", "South Indian, North Indian", "90 Bellandur Outer Ring Rd", "Bengaluru", "9845001010", 4.5, 35, "Fiery coastal seafood, tandoori platters & coconut curries."),
        ]
        restaurants = []
        for idx, (rname, cuisine, addr, city, phone, rating, dtime, desc) in enumerate(rest_specs):
            owner = User(
                name=f"Owner {idx+1} ({rname.split()[0]})",
                email=f"owner{idx+1}@foodiego.com",
                password_hash=hash_password("password123"),
                phone=phone,
                role="restaurant_owner",
            )
            db.session.add(owner)
            db.session.flush()
            c1, c2 = PALETTES[idx % len(PALETTES)]
            img_url = generate_card_image(f"rest_{idx+1}.jpg", rname, cuisine, c1, c2)
            rest = Restaurant(
                owner_id=owner.id,
                name=rname,
                description=desc,
                cuisine_type=cuisine,
                address=addr,
                city=city,
                phone=phone,
                image_url=img_url,
                rating=rating,
                total_reviews=18 + idx * 4,
                is_approved=True,
                is_open=True,
                delivery_time_mins=dtime,
                min_order_amount=99.0,
            )
            db.session.add(rest)
            db.session.flush()
            restaurants.append(rest)

        # 4. Food Items (56 items across 10 restaurants & 10 categories)
        food_catalog = [
            # Spice Route Kitchen (0)
            (0, "North Indian", "Butter Chicken Masala", "Creamy tomato gravy with charcoal-grilled chicken.", 320, False, 40),
            (0, "North Indian", "Paneer Tikka Lababdar", "Charred cottage cheese cubes in spiced cashew gravy.", 280, True, 45),
            (0, "Biryani", "Awadhi Chicken Biryani", "Fragrant saffron basmati layered with spiced chicken.", 295, False, 35),
            (0, "North Indian", "Dal Makhani", "Slow-simmered black lentils with butter & cream.", 220, True, 50),
            (0, "North Indian", "Garlic Butter Naan", "Tandoor-baked leavened flatbread brushed with garlic butter.", 65, True, 100),
            (0, "Beverages", "Mango Lassi", "Thick sweet yogurt smoothie blended with Alphonso mango.", 110, True, 40),
            # Crust & Crumb Pizzeria (1)
            (1, "Pizza", "Margherita Classica", "San Marzano tomato, fresh mozzarella & basil leaves.", 299, True, 35),
            (1, "Pizza", "Pepperoni Feast", "Loaded chicken pepperoni with extra mozzarella.", 399, False, 30),
            (1, "Pizza", "Farmhouse Veggie Pizza", "Capsicum, sweet corn, olives, onions & jalapenos.", 349, True, 40),
            (1, "Pizza", "Smoked BBQ Chicken Pizza", "Tangy BBQ chicken, red onions & cheddar drizzle.", 429, False, 25),
            (1, "Pizza", "Cheesy Garlic Breadsticks", "Oven-baked garlic bread with melted herb cheese.", 169, True, 60),
            (1, "Beverages", "Classic Peach Iced Tea", "Chilled brewed tea infused with ripe peach syrup.", 129, True, 50),
            # BurgerCraft Studio (2)
            (2, "Burgers", "Double Smash Chicken Burger", "Crispy seared double patty with house secret sauce.", 279, False, 40),
            (2, "Burgers", "Crispy Paneer Crunch Burger", "Spiced paneer fillet with lettuce & chipotle mayo.", 239, True, 45),
            (2, "Burgers", "Truffle Mushroom Veg Burger", "Roasted portobello, swiss cheese & caramelized onions.", 269, True, 30),
            (2, "Burgers", "Peri Peri Fries", "Golden crinkle-cut fries dusted with fiery peri peri.", 139, True, 80),
            (2, "Beverages", "Belgian Chocolate Shake", "Rich dark chocolate milkshake topped with whipped cream.", 179, True, 40),
            # Dosa Darbar (3)
            (3, "South Indian", "Ghee Roast Masala Dosa", "Golden crispy crepe roasted in pure ghee with spiced potato.", 145, True, 60),
            (3, "South Indian", "Mysore Rava Dosa", "Spicy red-chutney semolina dosa served with sambar.", 155, True, 50),
            (3, "South Indian", "Steamed Idli Vada Combo", "2 fluffy idlis & 1 crispy medu vada with coconut chutney.", 110, True, 70),
            (3, "South Indian", "Pongal & Sambar Bowl", "Comforting pepper-ghee rice & lentil mash.", 130, True, 40),
            (3, "Beverages", "South Indian Filter Coffee", "Strong frothy decoction coffee served piping hot.", 65, True, 90),
            # Wok & Roll Express (4)
            (4, "Chinese", "Schezwan Hakka Noodles", "Wok-tossed noodles with crisp veggies & spicy Schezwan.", 210, True, 50),
            (4, "Chinese", "Chicken Burnt Garlic Fried Rice", "Aromatic rice stir-fried with tender chicken & garlic.", 245, False, 45),
            (4, "Chinese", "Crispy Chilli Paneer", "Cottage cheese tossed in spicy soy-chilli bell pepper glaze.", 235, True, 40),
            (4, "Chinese", "Honey Chilli Chicken", "Crunchy chicken strips glazed with honey & sesame.", 265, False, 35),
            (4, "Chinese", "Veg Spring Rolls", "Crispy golden rolls stuffed with seasoned glass noodles.", 165, True, 60),
            # GreenBowl Organics (5)
            (5, "Healthy Bowls", "Grilled Chicken Quinoa Bowl", "Herb chicken, quinoa, avocado, cherry tomatoes & greens.", 329, False, 35),
            (5, "Healthy Bowls", "Mediterranean Falafel Bowl", "Crispy falafel, hummus, pita, cucumber & tahini drizzle.", 289, True, 40),
            (5, "Healthy Bowls", "Teriyaki Tofu Buddha Bowl", "Glazed organic tofu, edamame, brown rice & sesame slaw.", 299, True, 35),
            (5, "Healthy Bowls", "Caesar Kale Salad", "Baby kale, roasted chickpeas, parmesan & creamy dressing.", 239, True, 40),
            (5, "Beverages", "Cold-Pressed Green Detox", "Fresh spinach, cucumber, green apple & ginger juice.", 159, True, 45),
            # SugarRush Bakery (6)
            (6, "Desserts", "Belgian Dark Chocolate Cake", "Decadent 3-layer fudge ganache pastry slice.", 199, True, 35),
            (6, "Desserts", "Molten Choco Lava Brownie", "Warm gooey brownie filled with melted chocolate.", 149, True, 50),
            (6, "Desserts", "Classic Tiramisu Cup", "Espresso-soaked sponge layered with mascarpone cream.", 229, True, 25),
            (6, "Desserts", "Red Velvet Cheesecake", "Tangy cream cheese swirl on velvety cocoa sponge.", 219, True, 30),
            (6, "Beverages", "Caramel Cold Coffee", "Creamy espresso blended with salted caramel drizzle.", 169, True, 55),
            (6, "Desserts", "Gulab Jamun Cheesecake", "Fusion dessert combining warm jamun & baked cheesecake.", 249, True, 25),
            # Royal Dum House (7)
            (7, "Biryani", "Hyderabadi Chicken Dum Biryani", "Slow-cooked aromatic basmati with saffron & fried onions.", 310, False, 50),
            (7, "Biryani", "Mutton Dum Biryani", "Tender marinated mutton sealed in fragrant spice rice.", 410, False, 30),
            (7, "Biryani", "Subz Nizami Veg Biryani", "Garden vegetables, paneer & mint layered dum rice.", 255, True, 45),
            (7, "Biryani", "Egg Dum Biryani", "Spiced boiled eggs nested in aromatic saffron biryani.", 235, False, 40),
            (7, "North Indian", "Mirchi Ka Salan", "Traditional nutty sesame & tamarind gravy.", 110, True, 60),
            (7, "Desserts", "Double Ka Meetha", "Royal saffron-cardamom bread pudding with nuts.", 140, True, 35),
            # Chaat Junction (8)
            (8, "Street Food", "Pani Puri Shots (8 pcs)", "Crispy puris filled with spiced potato & tangy mint water.", 89, True, 80),
            (8, "Street Food", "Dahi Papdi Chaat", "Crunchy papdi topped with chilled curd & sweet chutneys.", 115, True, 60),
            (8, "Street Food", "Bombay Masala Pav Bhaji", "Buttery spiced vegetable mash served with toasted pav.", 149, True, 50),
            (8, "Street Food", "Chicken Kathi Roll", "Smoky tikka chicken wrapped in flaky paratha with mint mayo.", 179, False, 45),
            (8, "Street Food", "Paneer Tikka Roll", "Grilled spiced paneer & pickled onions in warm paratha.", 159, True, 50),
            (8, "Street Food", "Samosa Chole Chaat", "Crushed Punjabi samosas topped with spiced chickpeas.", 125, True, 60),
            # Coastal Flame Grill (9)
            (9, "North Indian", "Tandoori Chicken Half", "Smoky yogurt-marinated half chicken roasted in clay oven.", 339, False, 30),
            (9, "South Indian", "Mangalorean Fish Curry", "Tangy coconut-tamarind coastal curry with king fish.", 389, False, 25),
            (9, "South Indian", "Malabar Parotta (2 pcs)", "Flaky layered Kerala flatbread perfect with curries.", 95, True, 70),
            (9, "Biryani", "Coastal Prawn Biryani", "Succulent spiced prawns layered with fragrant rice.", 429, False, 25),
            (9, "North Indian", "Malai Broccoli Tikka", "Charred broccoli florets in creamy cheese marinade.", 249, True, 35),
            (9, "Beverages", "Kokum Cooler", "Refreshing sweet-tangy coastal kokum drink.", 99, True, 50),
        ]

        food_items = []
        for idx, (r_idx, cat_name, fname, fdesc, price, is_veg, qty) in enumerate(food_catalog):
            c1, c2 = PALETTES[(idx + r_idx) % len(PALETTES)]
            img_url = generate_card_image(
                f"food_{idx+1}.jpg",
                fname,
                f"Rs.{price} | {restaurants[r_idx].name}",
                c1,
                c2,
                badge="VEG" if is_veg else "NON-VEG",
            )
            fi = FoodItem(
                restaurant_id=restaurants[r_idx].id,
                category_id=categories[cat_name].id,
                name=fname,
                description=fdesc,
                price=float(price),
                is_veg=is_veg,
                quantity=qty,
                is_available=True,
                image_url=img_url,
                rating=round(4.1 + (idx % 9) * 0.1, 1),
            )
            db.session.add(fi)
            db.session.flush()
            food_items.append(fi)

        # 5. Delivery Partners (5)
        partner_specs = [
            ("Ravi Kumar", "partner1@foodiego.com", "9900112201", "Bike", "KA-01-HG-4421", "DL-KA-2021-8812", "Indiranagar", True, 4.8, 124, 9850.0),
            ("Arjun Nair", "partner2@foodiego.com", "9900112202", "Scooter", "KA-03-JK-7782", "DL-KA-2020-3341", "Koramangala", True, 4.7, 98, 7640.0),
            ("Suresh Yadav", "partner3@foodiego.com", "9900112203", "Bike", "KA-05-MN-1190", "DL-KA-2022-5590", "Jayanagar", True, 4.6, 86, 6720.0),
            ("Vikram Singh", "partner4@foodiego.com", "9900112204", "EV Scooter", "KA-02-EV-3029", "DL-KA-2023-1120", "HSR Layout", False, 4.5, 54, 4120.0),
            ("Manoj Gowda", "partner5@foodiego.com", "9900112205", "Bike", "KA-04-PQ-6612", "DL-KA-2019-9943", "MG Road", True, 4.9, 142, 11430.0),
        ]
        partners = []
        for name, email, phone, vtype, vnum, lic, loc, online, rating, dels, earn in partner_specs:
            u = User(
                name=name,
                email=email,
                password_hash=hash_password("password123"),
                phone=phone,
                role="delivery_partner",
            )
            db.session.add(u)
            db.session.flush()
            p = DeliveryPartner(
                user_id=u.id,
                vehicle_type=vtype,
                vehicle_number=vnum,
                license_number=lic,
                is_online=online,
                is_available=online,
                current_location=loc,
                rating=rating,
                total_deliveries=dels,
                total_earnings=earn,
            )
            db.session.add(p)
            db.session.flush()
            partners.append(p)

        # 6. Customers (10) with addresses & carts
        customer_names = [
            "Aarav Sharma", "Priya Patel", "Rohan Verma", "Sneha Reddy", "Karthik Iyer",
            "Ananya Gupta", "Rahul Joshi", "Divya Menon", "Siddharth Rao", "Meera Nair",
        ]
        customer_areas = [
            ("Flat 402, Greenview Apts, Indiranagar", "560038", "Near Metro Station"),
            ("18, Sunrise Residency, Koramangala", "560034", "Near Sony Signal"),
            ("Plot 7, Palm Meadows, Whitefield", "560066", "Opposite Tech Park"),
            ("22B, Lakeview Towers, HSR Layout", "560102", "Near Agara Lake"),
            ("9, Heritage Villa, Jayanagar", "560011", "4th Block Park"),
            ("301, Sky Heights, MG Road", "560001", "Near Trinity Circle"),
            ("55, Rosewood Enclave, Malleshwaram", "560003", "8th Cross"),
            ("104, Maple Suites, Bellandur", "560103", "Near Ecospace"),
            ("16, Cedar Homes, BTM Layout", "560076", "2nd Stage"),
            ("702, Silver Oak, JP Nagar", "560078", "6th Phase"),
        ]
        customers = []
        for idx, cname in enumerate(customer_names):
            u = User(
                name=cname,
                email=f"customer{idx+1}@foodiego.com",
                password_hash=hash_password("password123"),
                phone=f"98110022{idx+10}",
                role="customer",
            )
            db.session.add(u)
            db.session.flush()
            db.session.add(Cart(customer_id=u.id))
            aline, pin, lm = customer_areas[idx]
            db.session.add(
                Address(
                    user_id=u.id,
                    label="Home",
                    address_line=aline,
                    city="Bengaluru",
                    pincode=pin,
                    landmark=lm,
                    is_default=True,
                )
            )
            customers.append(u)

        # 7. Coupons (5)
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        coupon_specs = [
            ("WELCOME50", "50% off up to ₹150 on your first order", "percentage", 50, 199, 150, 500),
            ("FOODIE20", "Flat 20% off up to ₹120 on orders ₹299+", "percentage", 20, 299, 120, 1000),
            ("FEAST100", "Flat ₹100 off on orders above ₹499", "flat", 100, 499, 100, 300),
            ("SPICY15", "15% off up to ₹80 on orders ₹249+", "percentage", 15, 249, 80, 400),
            ("FREEDEL", "Flat ₹40 off delivery on orders ₹149+", "flat", 40, 149, 40, 800),
        ]
        for code, desc, dtype, dval, min_amt, max_disc, ulim in coupon_specs:
            db.session.add(
                Coupon(
                    code=code,
                    description=desc,
                    discount_type=dtype,
                    discount_value=float(dval),
                    min_order_amount=float(min_amt),
                    max_discount_amount=float(max_disc),
                    valid_from=now - timedelta(days=5),
                    valid_until=now + timedelta(days=120),
                    usage_limit=ulim,
                    used_count=12,
                    is_active=True,
                )
            )

        # 8. Sample Orders across statuses
        sample_orders = [
            (customers[0], restaurants[0], partners[0], "delivered", "upi", 0, [0, 4], 5, 5, "Rich creamy butter chicken and hot naan! Super fast delivery."),
            (customers[1], restaurants[1], partners[1], "delivered", "cod", 1, [6, 10], 4, 5, "Delicious crust and fresh basil."),
            (customers[2], restaurants[7], partners[2], "delivered", "upi", 2, [38, 42], 5, 4, "Best Hyderabadi dum biryani in town!"),
            (customers[3], restaurants[3], partners[0], "out_for_delivery", "upi", 0, [17, 21], None, None, None),
            (customers[4], restaurants[2], None, "ready_for_pickup", "cod", 0, [12, 15], None, None, None),
            (customers[5], restaurants[0], None, "placed", "upi", 0, [1, 2], None, None, None),
            (customers[6], restaurants[4], partners[4], "delivered", "cod", 3, [22, 24], 4, 4, "Spicy noodles were great, slightly delayed in traffic."),
            (customers[7], restaurants[6], partners[1], "delivered", "upi", 5, [32, 33], 5, 5, "Heavenly molten lava brownie!"),
        ]

        for idx, (cust, rest, partner, status, pmethod, days_ago, fi_indices, r_rat, d_rat, rev_text) in enumerate(sample_orders):
            created = now - timedelta(days=days_ago, hours=idx % 6 + 1)
            delivered = created + timedelta(minutes=38) if status == "delivered" else None
            chosen_items = [food_items[i] for i in fi_indices]
            subtotal = sum(fi.price * (1 if j == 0 else 2) for j, fi in enumerate(chosen_items))
            del_chg = 0.0 if subtotal >= 499 else 40.0
            tax = round(subtotal * 0.05, 2)
            total = round(subtotal + del_chg + tax, 2)
            earning = round(35.0 + subtotal * 0.05, 2)

            addr = Address.query.filter_by(user_id=cust.id).first()
            o = Order(
                order_number=f"FGSEED{1001 + idx}",
                customer_id=cust.id,
                restaurant_id=rest.id,
                delivery_partner_id=partner.id if partner else None,
                address_id=addr.id if addr else None,
                delivery_address_snapshot=addr.format_full() if addr else "Bengaluru",
                delivery_instructions="Please ring the bell once.",
                status=status,
                subtotal=round(subtotal, 2),
                delivery_charge=del_chg,
                tax_amount=tax,
                discount_amount=0.0,
                total_amount=total,
                payment_method=pmethod,
                payment_status="paid" if (pmethod == "upi" or status == "delivered") else "pending",
                delivery_earning=earning,
                created_at=created,
                updated_at=delivered or created,
                delivered_at=delivered,
            )
            db.session.add(o)
            db.session.flush()

            for j, fi in enumerate(chosen_items):
                qty = 1 if j == 0 else 2
                db.session.add(
                    OrderItem(
                        order_id=o.id,
                        food_item_id=fi.id,
                        food_name=fi.name,
                        price=fi.price,
                        quantity=qty,
                        subtotal=round(fi.price * qty, 2),
                        is_veg=fi.is_veg,
                    )
                )

            db.session.add(
                Payment(
                    order_id=o.id,
                    user_id=cust.id,
                    payment_method=pmethod,
                    amount=total,
                    status=o.payment_status,
                    transaction_id=f"UPI-SEED{1001+idx}" if pmethod == "upi" else None,
                    upi_id=f"{cust.email.split('@')[0]}@upi" if pmethod == "upi" else None,
                    paid_at=created if o.payment_status == "paid" else None,
                    created_at=created,
                )
            )

            if status == "delivered" and rev_text:
                db.session.add(
                    Review(
                        order_id=o.id,
                        customer_id=cust.id,
                        restaurant_id=rest.id,
                        delivery_partner_id=partner.id if partner else None,
                        restaurant_rating=r_rat,
                        delivery_rating=d_rat,
                        comment=rev_text,
                        complaint_flag=(idx == 6),
                        created_at=delivered + timedelta(minutes=15),
                    )
                )

        db.session.add(
            Notification(
                user_id=customers[0].id,
                title="Welcome to FoodieGo!",
                message="Use coupon WELCOME50 to get 50% off up to ₹150 on your next order.",
                type="promo",
            )
        )
        db.session.commit()
        print("=================================================")
        print("FoodieGo SQLite Database Seeded Successfully!")
        print(f"Database file : {app.config['DB_PATH']}")
        print(f"Users         : {User.query.count()}")
        print(f"Restaurants   : {Restaurant.query.count()}")
        print(f"Categories    : {Category.query.count()}")
        print(f"Food Items    : {FoodItem.query.count()}")
        print(f"Partners      : {DeliveryPartner.query.count()}")
        print(f"Coupons       : {Coupon.query.count()}")
        print(f"Orders        : {Order.query.count()}")
        print("=================================================")


if __name__ == "__main__":
    seed_database(reset=True)
