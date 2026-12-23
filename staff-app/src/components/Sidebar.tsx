import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

interface NavItem {
  label: string;
  path: string;
  roles: string[];
  comingSoon?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const GROUPS: NavGroup[] = [
  {
    title: "Cinema Operations",
    items: [
      { label: "Movies", path: "/movies", roles: ["admin"] },
      { label: "Screening Management", path: "/screenings", roles: ["branch_manager", "admin"] },
      { label: "Halls & Seats", path: "/auditoriums", roles: ["branch_manager", "admin"] },
      { label: "Bookings & Tickets", path: "/ticketing", roles: ["ticketing", "admin"] },
      { label: "Concessions & POS", path: "/concessions", roles: ["ticketing", "branch_manager", "admin"], comingSoon: true },
    ],
  },
  {
    title: "Branch Management",
    items: [
      { label: "Staff & Workforce", path: "/staff", roles: ["branch_manager", "admin"] },
      { label: "Maintenance & Facilities", path: "/maintenance", roles: ["branch_manager", "admin"], comingSoon: true },
      { label: "HQ Communications", path: "/communications", roles: ["branch_manager", "admin"], comingSoon: true },
    ],
  },
  {
    title: "Business & Finance",
    items: [
      { label: "Business Performance", path: "/dashboard", roles: ["branch_manager", "admin"] },
      { label: "Sales & Revenue", path: "/dashboard", roles: ["branch_manager", "admin"] },
      { label: "Cash Management", path: "/cash", roles: ["branch_manager", "admin"], comingSoon: true },
      { label: "Expenses & Purchases", path: "/expenses", roles: ["branch_manager", "admin"], comingSoon: true },
      { label: "Inventory & Stock", path: "/inventory", roles: ["branch_manager", "admin"], comingSoon: true },
      { label: "Reconciliation", path: "/reconciliation", roles: ["branch_manager", "admin"], comingSoon: true },
      { label: "Business Reports", path: "/reports", roles: ["branch_manager", "admin"], comingSoon: true },
    ],
  },
  {
    title: "Account & Administration",
    items: [
      { label: "Branch Profile", path: "/branch", roles: ["branch_manager", "admin"] },
      { label: "Approvals & Requests", path: "/approvals", roles: ["branch_manager", "admin"], comingSoon: true },
      { label: "My Account & Settings", path: "/account", roles: ["ticketing", "branch_manager", "admin"] },
    ],
  },
];

export default function Sidebar() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <aside className="sidebar">
      {GROUPS.map((group) => {
        const visibleItems = group.items.filter((item) => item.roles.includes(user.role));
        if (visibleItems.length === 0) return null;
        return (
          <div key={group.title} className="sidebar-group">
            <h4>{group.title}</h4>
            {visibleItems.map((item) =>
              item.comingSoon ? (
                <span key={item.label} className="sidebar-link sidebar-link-soon" title="Not built yet">
                  {item.label} <em>soon</em>
                </span>
              ) : (
                <NavLink
                  key={item.label}
                  to={item.path}
                  className={({ isActive }) => (isActive ? "sidebar-link active" : "sidebar-link")}
                >
                  {item.label}
                </NavLink>
              )
            )}
          </div>
        );
      })}
    </aside>
  );
}