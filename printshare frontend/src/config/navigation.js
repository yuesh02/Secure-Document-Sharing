
import {
  LayoutDashboard,
  Files,
  ClipboardCheck,
  History,
  Settings,
  ScanQrCode,
  Printer,
  Users,
  Store,
  ClipboardList,
  FilePenLine,
} from "lucide-react";

export const navigation = {
  // ================= USER PORTAL =================
  USER: [
    {
      section: "MAIN MENU",
      items: [
        {
          label: "Dashboard",
          path: "/user/dashboard",
          icon: LayoutDashboard,
        },
        {
          label: "My Documents",
          path: "/user/documents",
          icon: Files,
        },
      ],
    },
    {
      section: "WORKFLOW",
      items: [
        {
          label: "Pending Approvals",
          path: "/user/approvals",
          icon: ClipboardCheck,
        },
        {
          label: "Version History",
          path: "/user/versions",
          icon: History,
        },
      ],
    },
    {
      section: "SECURITY",
      items: [
        {
          label: "Audit History",
          path: "/user/audit",
          icon: ClipboardList,
        },
        {
          label: "Settings",
          path: "/user/settings",
          icon: Settings,
        },
      ],
    },
  ],

  // ================= PRINT SHOP PORTAL =================
  PRINT_SHOP: [
    {
      section: "MAIN MENU",
      items: [
        {
          label: "Dashboard",
          path: "/shop/dashboard",
          icon: LayoutDashboard,
        },
        {
          label: "Scan / Enter Token",
          path: "/shop/scan-token",
          icon: ScanQrCode,
        },
        {
          label: "Pending Requests",
          path: "/shop/requests",
          icon: History,
        },
        {
          label: "Approved Print Jobs",
          path: "/shop/approved-jobs",
          icon: Printer,
        },
      ],
    },
    {
      section: "WORKFLOW",
      items: [
        {
          label: "Submit Edit",
          path: "/shop/submit-edit",
          icon: FilePenLine,
        },
        {
          label: "Request History",
          path: "/shop/history",
          icon: ClipboardList,
        },
      ],
    },
    {
      section: "ACCOUNT",
      items: [
        {
          label: "Settings",
          path: "/shop/settings",
          icon: Settings,
        },
      ],
    },
  ],

  // ================= ADMIN PORTAL =================
  ADMIN: [
    {
      section: "MAIN MENU",
      items: [
        {
          label: "Dashboard",
          path: "/admin/dashboard",
          icon: LayoutDashboard,
        },
        {
          label: "User Management",
          path: "/admin/users",
          icon: Users,
        },
        {
          label: "Print Shop Management",
          path: "/admin/print-shops",
          icon: Store,
        },
        
      ],
    },
    {
      section: "MONITORING",
      items: [
        {
          label: "Document Metadata",
          path: "/admin/documents",
          icon: Files,
        },
        {
          label: "Global Audit Logs",
          path: "/admin/audit-logs",
          icon: ClipboardList,
        },
      ],
    },
    {
      section: "ACCOUNT",
      items: [
        {
          label: "Settings",
          path: "/admin/settings",
          icon: Settings,
        },
      ],
    },
  ],
};
