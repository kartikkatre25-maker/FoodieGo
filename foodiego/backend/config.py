import os
from datetime import timedelta

BASE_DIR = os.path.abspath(os.path.dirname(__file__))


class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY", "foodiego-local-dev-secret-key-change-in-prod-2026")
    JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY", "foodiego-jwt-secret-key-local-sqlite-2026")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(days=7)

    # Strictly local SQLite database file: backend/foodiego.db
    DB_PATH = os.path.join(BASE_DIR, "foodiego.db")
    SQLALCHEMY_DATABASE_URI = f"sqlite:///{DB_PATH}"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {
        "connect_args": {"check_same_thread": False, "timeout": 30},
    }

    # Local uploads directory
    UPLOAD_FOLDER = os.path.join(BASE_DIR, "uploads")
    MAX_CONTENT_LENGTH = 5 * 1024 * 1024  # 5 MB
    ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "webp", "svg", "gif"}

    # Platform pricing defaults (validated strictly on backend)
    DELIVERY_CHARGE_BASE = 40.0
    FREE_DELIVERY_THRESHOLD = 499.0
    TAX_RATE = 0.05  # 5% GST
    DELIVERY_PARTNER_BASE_PAY = 35.0
    DELIVERY_PARTNER_COMMISSION_RATE = 0.05  # +5% of order subtotal
