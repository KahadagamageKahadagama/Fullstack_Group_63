import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

interface NavItem {
  label: string;
  path: string;
  roles: string[];
}
interface NavGroup {
  title: string;
  items: NavItem[];
}

const GROUPS: NavGroup[] = [
  {
    title: "Cinema Operations",
    items: [
      { label: "Screening Management", path: "/screenings", roles: ["branch_manager", "admin"] },
      { label: "Halls & Seats", path: "/auditoriums", roles: ["branch_manager", "admin"] },
      { label: "Ticketing", path: "/ticketing", roles: ["ticketing", "admin"] },
      { label: "Box Office", path: "/box-office", roles: ["ticketing", "admin"] },
    ],
  },
  {
    title: "Branch Management",
    items: [
      { label: "Staff & Workforce", path: "/staff", roles: ["branch_manager", "admin"] },
      { label: "Reviews & Moderation", path: "/reviews", roles: ["branch_manager", "admin"] },
    ],
  },
  {
    title: "Business & Finance",
    items: [
      { label: "Business Performance", path: "/dashboard", roles: ["branch_manager", "admin"] },
      { label: "Sales & Revenue", path: "/revenue", roles: ["branch_manager", "admin"] },
    ],
  },
  {
    title: "Account & Administration",
    items: [
      { label: "Branch Profile", path: "/branch", roles: ["branch_manager", "admin"] },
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
            {visibleItems.map((item) => (
              <NavLink
                key={item.label}
                to={item.path}
                className={({ isActive }) => (isActive ? "sidebar-link active" : "sidebar-link")}
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        );
      })}
    </aside>
  );
}