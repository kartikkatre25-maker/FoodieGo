import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import Navbar from "../components/Navbar";

const ROLE_LABELS = {
  customer: "Customer",
  restaurant_owner: "Restaurant Owner",
  delivery_partner: "Delivery Partner",
  admin: "Admin",
};

const DASHBOARD_PATHS = {
  customer: "/customer",
  restaurant_owner: "/restaurant",
  delivery_partner: "/delivery",
  admin: "/admin",
};

export default function AuthPage() {
  const { role = "customer" } = useParams();
  const navigate = useNavigate();
  const { login } = useAuth();

  const [isRegister, setIsRegister] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    restaurant_name: "",
    restaurant_address: "",
    cuisine_type: "",
    vehicle_type: "Scooter",
    vehicle_number: "",
    license_number: "",
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (isRegister && role !== "admin") {
        const res = await api.post("/auth/register", { ...form, role });
        login(res.data.token, res.data.user);
      } else {
        const res = await api.post("/auth/login", {
          email: form.email,
          password: form.password,
          role,
        });
        login(res.data.token, res.data.user);
      }
      navigate(DASHBOARD_PATHS[role] || "/");
    } catch (err) {
      setError(err.response?.data?.error || "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-orange-50/40">
      <Navbar />
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-8">
          <div className="text-center mb-6">
            <span className="inline-block bg-orange-100 text-orange-700 text-xs font-bold uppercase px-3 py-1 rounded-full">
              {ROLE_LABELS[role] || "Portal"}
            </span>
            <h1 className="mt-3 text-2xl font-extrabold text-slate-900">
              {isRegister ? "Create Account" : "Welcome Back"}
            </h1>
          </div>

          {error && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <>
                <input
                  type="text"
                  placeholder="Full Name"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                <input
                  type="tel"
                  placeholder="Phone Number"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </>
            )}

            <input
              type="email"
              placeholder="Email Address"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
            <input
              type="password"
              placeholder="Password (min 6 chars)"
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
            />

            {isRegister && role === "restaurant_owner" && (
              <>
                <input
                  type="text"
                  placeholder="Restaurant Name"
                  required
                  value={form.restaurant_name}
                  onChange={(e) => setForm({ ...form, restaurant_name: e.target.value })}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                <input
                  type="text"
                  placeholder="Restaurant Address"
                  required
                  value={form.restaurant_address}
                  onChange={(e) => setForm({ ...form, restaurant_address: e.target.value })}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                <input
                  type="text"
                  placeholder="Cuisine Type (e.g. North Indian)"
                  value={form.cuisine_type}
                  onChange={(e) => setForm({ ...form, cuisine_type: e.target.value })}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </>
            )}

            {isRegister && role === "delivery_partner" && (
              <>
                <select
                  value={form.vehicle_type}
                  onChange={(e) => setForm({ ...form, vehicle_type: e.target.value })}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                >
                  <option value="Scooter">Scooter</option>
                  <option value="Bike">Bike</option>
                  <option value="Electric Scooter">Electric Scooter</option>
                </select>
                <input
                  type="text"
                  placeholder="Vehicle Number (e.g. KA-01-AB-1234)"
                  required
                  value={form.vehicle_number}
                  onChange={(e) => setForm({ ...form, vehicle_number: e.target.value })}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                <input
                  type="text"
                  placeholder="Driving License Number"
                  required
                  value={form.license_number}
                  onChange={(e) => setForm({ ...form, license_number: e.target.value })}
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 rounded-xl transition disabled:opacity-60"
            >
              {loading ? "Please wait..." : isRegister ? "Register" : "Sign In"}
            </button>
          </form>

          {role !== "admin" && (
            <div className="mt-6 text-center text-sm text-slate-600">
              {isRegister ? "Already have an account?" : "New to FoodieGo?"}{" "}
              <button
                type="button"
                onClick={() => {
                  setIsRegister(!isRegister);
                  setError("");
                }}
                className="text-orange-600 font-bold hover:underline"
              >
                {isRegister ? "Sign In" : "Register Now"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
