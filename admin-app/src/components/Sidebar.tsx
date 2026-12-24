import { NavLink } from "react-router-dom";

interface NavItem {
  label: string;
  path: string;
}
interface NavGroup {
  title: string;
  items: NavItem[];
}

const GROUPS: NavGroup[] = [
  {
    title: "Franchise Management",
    items: [
      { label: "Branch Management", path: "/branches" },
      { label: "User & Role Management", path: "/users" },
    ],
  },
  {
    title: "Movie & Content Management",
    items: [{ label: "Movie Catalogue", path: "/movies" }],
  },
  {
    title: "Business Operations",
    items: [
      { label: "Franchise Performance", path: "/performance" },
      { label: "Reports & Analytics", path: "/reports" },
    ],
  },
  {
    title: "Account & Administration",
    items: [{ label: "My Account & Settings", path: "/account" }],
  },
];

export default function Sidebar() {
  return (
    <aside className="sidebar">
      {GROUPS.map((group) => (
        <div key={group.title} className="sidebar-group">
          <h4>{group.title}</h4>
          {group.items.map((item) => (
            <NavLink
              key={item.label}
              to={item.path}
              className={({ isActive }) => (isActive ? "sidebar-link active" : "sidebar-link")}
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      ))}
    </aside>
  );
}