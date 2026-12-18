import type { Role } from '@prisma/client';

/** Admin modules. Each admin route is guarded by one of these. */
export const MODULES = [
  'dashboard',
  'orders',
  'customers',
  'catalog',
  'production',
  'inventory',
  'procurement',
  'quality',
  'dispatch',
  'training',
  'fashion',
  'employees',
  'payroll',
  'recruitment',
  'finance',
  'assets',
  'reports',
  'website',
  'users',
  'settings',
  'demo',
] as const;

export type ModuleName = (typeof MODULES)[number];

/** Portal accounts (customers, students) never open the staff admin. */
export const PORTAL_ROLES: Role[] = ['CUSTOMER', 'STUDENT'];
export const isStaffRole = (r: Role) => !PORTAL_ROLES.includes(r);

/** Readable role names, also used by the admin. */
export const ROLE_LABEL: Record<Role, string> = {
  OWNER: 'Super administrator', MANAGER: 'Manager', DESIGNER: 'Designer', ACCOUNTANT: 'Accountant', STOREKEEPER: 'Storekeeper', SALES: 'Sales',
  GENERAL_MANAGER: 'General manager', SALES_MANAGER: 'Sales manager', SALES_OFFICER: 'Sales officer', PRODUCTION_MANAGER: 'Production manager',
  PRODUCTION_SUPERVISOR: 'Production supervisor', INVENTORY_MANAGER: 'Inventory manager', PROCUREMENT_OFFICER: 'Procurement officer',
  QUALITY_CONTROLLER: 'Quality controller', FINANCE_OFFICER: 'Finance officer', HR_MANAGER: 'HR manager', TRAINING_MANAGER: 'Training manager',
  TRAINER: 'Trainer', WAREHOUSE_OFFICER: 'Warehouse officer', CUSTOMER: 'Customer', STUDENT: 'Student',
};

/** Starting permissions. The owner can change them in Users & roles. */
export const DEFAULT_PERMISSIONS: Record<Exclude<Role, 'OWNER' | 'CUSTOMER' | 'STUDENT'>, ModuleName[]> = {
  MANAGER: ['dashboard', 'orders', 'customers', 'catalog', 'production', 'inventory', 'procurement', 'quality', 'dispatch', 'training', 'fashion', 'employees', 'recruitment', 'assets', 'reports', 'website'],
  DESIGNER: ['orders', 'production', 'fashion', 'training', 'catalog'],
  ACCOUNTANT: ['dashboard', 'employees', 'payroll', 'finance', 'training', 'reports'],
  STOREKEEPER: ['inventory', 'production'],
  SALES: ['orders', 'customers', 'fashion', 'catalog'],
  GENERAL_MANAGER: ['dashboard', 'orders', 'customers', 'catalog', 'production', 'inventory', 'procurement', 'quality', 'dispatch', 'training', 'employees', 'payroll', 'recruitment', 'finance', 'assets', 'reports', 'website'],
  SALES_MANAGER: ['dashboard', 'orders', 'customers', 'catalog', 'dispatch', 'reports'],
  SALES_OFFICER: ['orders', 'customers', 'catalog'],
  PRODUCTION_MANAGER: ['dashboard', 'production', 'inventory', 'quality', 'catalog', 'assets', 'reports'],
  PRODUCTION_SUPERVISOR: ['production', 'quality'],
  INVENTORY_MANAGER: ['dashboard', 'inventory', 'procurement', 'catalog', 'reports'],
  PROCUREMENT_OFFICER: ['inventory', 'procurement'],
  QUALITY_CONTROLLER: ['quality', 'production'],
  FINANCE_OFFICER: ['dashboard', 'finance', 'payroll', 'procurement', 'reports'],
  HR_MANAGER: ['dashboard', 'employees', 'payroll', 'recruitment', 'reports'],
  TRAINING_MANAGER: ['dashboard', 'training', 'reports'],
  TRAINER: ['training'],
  WAREHOUSE_OFFICER: ['inventory', 'dispatch'],
};

/** Who may approve each kind of step. The owner can change these in Settings → Approvals. */
export const APPROVAL_KEYS = ['quotation', 'purchaseRequest', 'purchaseOrder', 'productionCompletion', 'qualityRelease', 'payment', 'certificate'] as const;
export type ApprovalKey = (typeof APPROVAL_KEYS)[number];
export const DEFAULT_APPROVERS: Record<ApprovalKey, Role[]> = {
  quotation: ['GENERAL_MANAGER', 'SALES_MANAGER', 'MANAGER'],
  purchaseRequest: ['GENERAL_MANAGER', 'INVENTORY_MANAGER', 'PROCUREMENT_OFFICER', 'MANAGER'],
  purchaseOrder: ['GENERAL_MANAGER', 'FINANCE_OFFICER', 'MANAGER'],
  productionCompletion: ['GENERAL_MANAGER', 'PRODUCTION_MANAGER', 'MANAGER'],
  qualityRelease: ['QUALITY_CONTROLLER', 'PRODUCTION_MANAGER', 'GENERAL_MANAGER', 'MANAGER'],
  payment: ['FINANCE_OFFICER', 'ACCOUNTANT', 'GENERAL_MANAGER', 'SALES_MANAGER', 'MANAGER'],
  certificate: ['TRAINING_MANAGER', 'GENERAL_MANAGER', 'MANAGER'],
};
export const APPROVAL_LABEL: Record<ApprovalKey, string> = {
  quotation: 'Approve and send quotations', purchaseRequest: 'Approve purchase requests', purchaseOrder: 'Approve purchase orders',
  productionCompletion: 'Register finished goods (production completion)', qualityRelease: 'Release final inspections', payment: 'Record customer payments',
  certificate: 'Approve and issue certificates',
};
