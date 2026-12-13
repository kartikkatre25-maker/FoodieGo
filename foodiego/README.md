# FoodieGo — Local Database Food Delivery & Management System

FoodieGo is a full-stack food delivery and restaurant management platform built to run **100% locally** using **SQLite** (`backend/foodiego.db`) — with **zero** MongoDB, Firebase, Supabase, or cloud database dependencies.

---

## Tech Stack

- **Backend**: Python Flask, Flask-SQLAlchemy (SQLAlchemy 2.0), Flask-CORS, Flask-SocketIO (`threading` mode)
- **Database**: Local SQLite (`backend/foodiego.db`) with foreign keys & WAL mode enabled
- **Auth & Security**: JWT (`PyJWT`) + `bcrypt` password hashing, strict role-based authorization & backend price validation
- **Frontend**: React 18, Vite, Tailwind CSS, React Router, Axios, Lucide Icons, `socket.io-client`
- **Local Media**: Uploaded & generated food/restaurant images stored in `backend/uploads/`

---

## Project Structure

```text
foodiego/
├── frontend/
│   ├── src/
│   │   ├── components/       # Navbar, CartDrawer, OrderTimeline, Toast
│   │   ├── pages/            # HomePage, RestaurantDetailPage, AuthPortalPage
│   │   ├── dashboards/       # Customer, Restaurant, Delivery, Admin dashboards
│   │   ├── services/         # api.js (Axios + helpers)
│   │   ├── context/          # AuthContext, SocketContext, CartContext
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── app.py                # Flask + SocketIO entrypoint
│   ├── config.py             # SQLite path, uploads folder, pricing rules
│   ├── database.py           # SQLAlchemy instance + SQLite PRAGMAs
│   ├── models.py             # All 14 relational SQLite tables
│   ├── seed.py               # Local dataset & placeholder image generator
│   ├── routes/               # auth, public, restaurant, delivery, customer, admin
│   ├── controllers/          # helpers (pricing, coupons, uploads, SocketIO emits)
│   ├── middleware/           # auth.py (JWT + bcrypt + role decorators)
│   ├── uploads/              # Local food & restaurant images
│   └── foodiego.db           # Persistent local SQLite database
│
├── requirements.txt
└── README.md
```

---

## SQLite Database Tables (14)

1. `users`
2. `restaurants`
3. `delivery_partners`
4. `categories`
5. `food_items`
6. `orders`
7. `order_items`
8. `carts`
9. `cart_items`
10. `addresses`
11. `payments`
12. `coupons`
13. `reviews`
14. `notifications`

---

## Local Setup & Run Instructions (VS Code)

### 1. Open Project in VS Code
Open the folder:
```text
C:\Users\bhumi\.gemini\antigravity\scratch\foodiego
```

### 2. Install Backend Dependencies & Seed Database
Open Terminal 1 in VS Code:
```bash
pip install -r requirements.txt
cd backend
python seed.py
```
> Note: `seed.py` creates `backend/foodiego.db` and generates local food/restaurant images inside `backend/uploads/`. It already comes pre-seeded! Re-run `python seed.py` anytime to reset sample data.

### 3. Start the Flask + SocketIO Backend
In Terminal 1 (`backend/`):
```bash
python app.py
```
The backend runs at `http://127.0.0.1:5000`.

### 4. Install & Start the React Frontend
Open Terminal 2 in VS Code:
```bash
cd frontend
npm install
npm run dev
```
The frontend runs at `http://localhost:5173` (and proxies `/api`, `/uploads`, and `/socket.io` to `http://127.0.0.1:5000`).

---

## Sample Login Credentials

| Role | Portal URL | Email | Password |
| :--- | :--- | :--- | :--- |
| **Customer** | `/login/customer` | `customer1@foodiego.com` *(up to `customer10@foodiego.com`)* | `password123` |
| **Restaurant Owner** | `/login/restaurant_owner` | `owner1@foodiego.com` *(up to `owner10@foodiego.com`)* | `password123` |
| **Delivery Partner** | `/login/delivery_partner` | `partner1@foodiego.com` *(up to `partner5@foodiego.com`)* | `password123` |
| **Admin** | `/login/admin` | `admin@foodiego.com` | `admin123` |

*(Each login portal also includes a convenient **Auto-fill Credentials** button.)*

### Sample Coupons
- `WELCOME50` — 50% off up to ₹150 (min ₹199)
- `FOODIE20` — 20% off up to ₹120 (min ₹299)
- `FEAST100` — Flat ₹100 off (min ₹499)
- `SPICY15` — 15% off up to ₹80 (min ₹249)
- `FREEDEL` — Flat ₹40 off (min ₹149)

---

## API Overview

### Auth (`/api/auth`)
- `POST /api/auth/register` — Register as `customer`, `restaurant_owner`, or `delivery_partner`
- `POST /api/auth/login` — Login with email, password, and role
- `GET /api/auth/me` — Current user details (JWT required)
- `PUT /api/auth/profile` — Update name, phone, or password
- `GET /api/auth/notifications` — List notifications
- `POST /api/auth/notifications/read-all` — Mark notifications read

### Public Discovery (`/api`)
- `GET /api/categories` — Active food categories
- `GET /api/restaurants` — Approved restaurants (`?search=`, `?cuisine=`, `?open=true`)
- `GET /api/restaurants/<id>` — Full restaurant menu & reviews
- `GET /api/foods` — Search/filter foods (`?search=`, `?category_id=`, `?is_veg=`, `?min_price=`, `?max_price=`, `?available_only=true`)
- `GET /api/coupons/active` — Active coupon codes

### Customer (`/api/customer`)
- `GET /api/customer/cart` — Get cart & server-calculated totals (`?coupon_code=`)
- `POST /api/customer/cart/items` — Add item (enforces single-restaurant rule; returns `409` on conflict unless `replace_cart: true`)
- `PUT /api/customer/cart/items/<id>` — Update item quantity
- `DELETE /api/customer/cart/items/<id>` — Remove item
- `DELETE /api/customer/cart` — Clear cart
- `POST /api/customer/coupons/apply` — Validate & apply coupon
- `GET/POST/DELETE /api/customer/addresses` — Manage saved delivery addresses
- `POST /api/customer/orders` — Place order (`cod` or simulated `upi`) with backend price validation
- `GET /api/customer/orders` — Order history & live tracking
- `POST /api/customer/orders/<id>/cancel` — Cancel eligible orders (`placed` / `accepted`)
- `POST /api/customer/orders/<id>/review` — Rate restaurant & delivery partner (or flag complaint)

### Restaurant Owner (`/api/restaurant`)
- `GET/PUT /api/restaurant/profile` — Manage profile & Open/Close status
- `GET/POST/PUT/DELETE /api/restaurant/foods` — Full menu CRUD + local image upload (`multipart/form-data`)
- `PATCH /api/restaurant/foods/<id>/toggle` — Toggle item availability
- `GET /api/restaurant/orders` — Incoming, active & historical orders
- `PATCH /api/restaurant/orders/<id>/status` — Transition: `accepted`, `rejected`, `preparing`, `ready_for_pickup`
- `GET /api/restaurant/analytics` — Daily/monthly sales & 7-day breakdown

### Delivery Partner (`/api/delivery`)
- `GET/PUT /api/delivery/profile` — Manage profile & vehicle info
- `PATCH /api/delivery/availability` — Online/Offline toggle
- `GET /api/delivery/requests` — Available `ready_for_pickup` orders
- `POST /api/delivery/orders/<id>/accept` — Atomic SQLite update preventing double-accept (`409` if already taken)
- `POST /api/delivery/orders/<id>/reject` — Decline request
- `GET /api/delivery/orders` — Assigned & delivered orders
- `PATCH /api/delivery/orders/<id>/status` — Transition: `picked_up`, `out_for_delivery`, `delivered`
- `GET /api/delivery/earnings` — Daily, weekly, monthly & total earnings

### Admin (`/api/admin`)
- `GET /api/admin/stats` — Platform KPIs & sales
- `GET /api/admin/users` & `PATCH /api/admin/users/<id>/toggle` — Manage users
- `GET /api/admin/restaurants` & `PATCH /api/admin/restaurants/<id>/approve` — Approve/suspend restaurants
- `GET /api/admin/delivery-partners` — View all partners
- `GET /api/admin/orders` — View all orders
- `GET/POST/PUT/DELETE /api/admin/categories` — Manage food categories
- `GET/POST/PATCH/DELETE /api/admin/coupons` — Manage coupons
- `GET /api/admin/reviews` — View reviews & flagged complaints

---

## Testing Checklist

1. Start backend (`python app.py`) and frontend (`npm run dev`).
2. Open 3 browser tabs/incognito windows:
   - Tab 1: Customer (`customer1@foodiego.com` / `password123`)
   - Tab 2: Restaurant Owner (`owner1@foodiego.com` / `password123`)
   - Tab 3: Delivery Partner (`partner1@foodiego.com` / `password123`)
3. Place an order as Customer (try adding items from two restaurants to verify the single-restaurant prompt, and apply `WELCOME50`).
4. Watch the order appear live in the Restaurant Owner dashboard → Accept → Preparing → Mark Ready for Pickup.
5. Watch the delivery request appear live in the Delivery Partner dashboard → Accept → Mark Picked Up → Out for Delivery → Mark Delivered.
6. Verify the Customer dashboard timeline updates in real time via Socket.IO → submit a 5-star review.
7. Log in as Admin (`admin@foodiego.com` / `admin123`) to inspect updated sales, orders, and reviews.
