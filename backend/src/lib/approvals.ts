import type { Request } from 'express';
import type { Role } from '@prisma/client';
import { prisma } from './prisma';
import { HttpError } from './http';
import { APPROVAL_LABEL, DEFAULT_APPROVERS, type ApprovalKey } from './modules';

/** The roles that may approve a step: the owner's setting, or the defaults. The owner can always approve. */
export async function approverRoles(key: ApprovalKey): Promise<Role[]> {
  const row = await prisma.setting.findUnique({ where: { key: 'approvals' } });
  const saved = (row?.value as Record<string, Role[]> | null)?.[key];
  return Array.isArray(saved) ? saved : DEFAULT_APPROVERS[key];
}

export async function canApprove(req: Request, key: ApprovalKey) {
  const role = req.user?.role;
  if (!role) return false;
  if (role === 'OWNER') return true;
  return (await approverRoles(key)).includes(role);
}

export async function requireApprover(req: Request, key: ApprovalKey) {
  if (!(await canApprove(req, key))) throw new HttpError(403, `Your role cannot do this: ${APPROVAL_LABEL[key].toLowerCase()}. Ask a manager.`);
}

/** Roles that only see their own work in a module (e.g. trainers see their own classes). */
export const isTrainer = (req: Request) => req.user?.role === 'TRAINER';
