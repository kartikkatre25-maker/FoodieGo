import os
from flask import Flask, send_from_directory, jsonify, request
from flask_cors import CORS
from flask_socketio import SocketIO, join_room
from config import Config
from database import db
from middleware.auth import decode_token
from models import User
from controllers.helpers import set_socketio

from routes.auth_routes import auth_bp
from routes.public_routes import public_bp
from routes.restaurant_routes import restaurant_bp
from routes.delivery_routes import delivery_bp
from routes.customer_routes import customer_bp
from routes.admin_routes import admin_bp


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)
    CORS(app, resources={r"/api/*": {"origins": "*"}, r"/uploads/*": {"origins": "*"}})

    db.init_app(app)

    socketio = SocketIO(
        app,
        cors_allowed_origins="*",
        async_mode="threading",
        logger=False,
        engineio_logger=False,
    )
    set_socketio(socketio)

    # Register blueprints
    app.register_blueprint(auth_bp)
    app.register_blueprint(public_bp)
    app.register_blueprint(restaurant_bp)
    app.register_blueprint(delivery_bp)
    app.register_blueprint(customer_bp)
    app.register_blueprint(admin_bp)

    @app.route("/uploads/<path:filename>")
    def serve_upload(filename):
        return send_from_directory(app.config["UPLOAD_FOLDER"], filename)

    @app.route("/api/health", methods=["GET"])
    def health_check():
        return jsonify({
            "status": "ok",
            "database": "sqlite",
            "db_file": os.path.basename(app.config["DB_PATH"]),
        }), 200

    @socketio.on("connect")
    def handle_connect(auth=None):
        token = None
        if isinstance(auth, dict):
            token = auth.get("token")
        if not token:
            token = request.args.get("token")
        if not token:
            return True  # allow anonymous listener if needed, just don't join private rooms
        try:
            payload = decode_token(token)
            user = User.query.get(int(payload["sub"]))
            if user and user.is_active:
                join_room(f"user_{user.id}")
                if user.role == "restaurant_owner" and user.restaurant:
                    join_room(f"restaurant_{user.restaurant.id}")
                elif user.role == "delivery_partner" and user.delivery_partner:
                    join_room(f"partner_{user.delivery_partner.id}")
                    join_room("delivery_partners")
                elif user.role == "admin":
                    join_room("admins")
        except Exception:
            pass
        return True

    @socketio.on("join_role_room")
    def handle_join_role_room(data):
        token = (data or {}).get("token")
        if not token:
            return
        try:
            payload = decode_token(token)
            user = User.query.get(int(payload["sub"]))
            if not user:
                return
            join_room(f"user_{user.id}")
            if user.role == "restaurant_owner" and user.restaurant:
                join_room(f"restaurant_{user.restaurant.id}")
            elif user.role == "delivery_partner" and user.delivery_partner:
                join_room(f"partner_{user.delivery_partner.id}")
                join_room("delivery_partners")
            elif user.role == "admin":
                join_room("admins")
        except Exception:
            pass

    @app.errorhandler(404)
    def not_found(e):
        return jsonify({"error": "Resource not found"}), 404

    @app.errorhandler(413)
    def too_large(e):
        return jsonify({"error": "Uploaded file exceeds 5 MB limit"}), 413

    with app.app_context():
        db.create_all()

    return app, socketio


app, socketio = create_app()

if __name__ == "__main__":
    print(f"FoodieGo backend starting with SQLite database: {Config.DB_PATH}")
    socketio.run(app, host="127.0.0.1", port=5000, debug=True, allow_unsafe_werkzeug=True)
