import { Link } from "react-router-dom";
import { Store, Bike, ShoppingBag, ShieldCheck, ArrowRight, Sparkles } from "lucide-react";
import Navbar from "../components/Navbar";

export default function LandingPage() {
  const portals = [
    {
      title: "Customer Portal",
      desc: "Browse 10+ local restaurants, filter veg/non-veg, apply coupons, and track orders live.",
      icon: ShoppingBag,
      to: "/login/customer",
      color: "bg-orange-500",
    },
    {
      title: "Restaurant Owner",
      desc: "Manage your menu, upload food photos, accept orders, and track daily & monthly sales.",
      icon: Store,
      to: "/login/restaurant_owner",
      color: "bg-slate-900",
    },
    {
      title: "Delivery Partner",
      desc: "Toggle online status, claim ready pickups, update delivery progress, and view earnings.",
      icon: Bike,
      to: "/login/delivery_partner",
      color: "bg-orange-600",
    },
    {
      title: "Admin Console",
      desc: "Approve restaurants, manage users, categories, coupons, and monitor platform sales.",
      icon: ShieldCheck,
      to: "/login/admin",
      color: "bg-slate-800",
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-50/70 via-white to-white">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 bg-orange-100 text-orange-700 px-4 py-1.5 rounded-full text-sm font-semibold mb-6">
            <Sparkles className="w-4 h-4" />
            <span>100% Local SQLite Database • Real-Time SocketIO</span>
          </div>
          <h1 className="text-4xl sm:text-6xl font-extrabold text-slate-900 tracking-tight leading-tight">
            Delicious food, delivered <span className="text-orange-500">fast & local.</span>
          </h1>
          <p className="mt-5 text-lg text-slate-600">
            FoodieGo connects hungry customers, local restaurants, and delivery partners in one unified real-time platform.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {portals.map((p) => {
            const Icon = p.icon;
            return (
              <Link
                key={p.title}
                to={p.to}
                className="group bg-white border border-slate-200 hover:border-orange-300 rounded-2xl p-6 shadow-sm hover:shadow-lg transition-all flex flex-col justify-between"
              >
                <div>
                  <div className={`${p.color} text-white w-12 h-12 rounded-xl flex items-center justify-center mb-4`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 group-hover:text-orange-600 transition">{p.title}</h2>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{p.desc}</p>
                </div>
                <div className="mt-6 flex items-center gap-1.5 text-sm font-semibold text-orange-600">
                  <span>Enter Portal</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
                </div>
              </Link>
            );
          })}
        </div>
      </main>
    </div>
  );
}
