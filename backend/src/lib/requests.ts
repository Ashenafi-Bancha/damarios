import type { OrderType } from '@prisma/client';

/**
 * Website requests that are not sales: they are followed up by contacting the person, and never become orders.
 * (Later modules can take them further: SUPPLIER into procurement, PARTNERSHIP into investor relations.)
 */
export const NON_ORDER_REQUESTS: OrderType[] = ['PLACEMENT', 'SUPPLIER', 'PARTNERSHIP'];

export const isOrderType = (t: OrderType) => !NON_ORDER_REQUESTS.includes(t);

/** How each kind is named in alerts and messages. */
export const REQUEST_LABEL: Partial<Record<OrderType, string>> = {
  PLACEMENT: 'placement enquiry',
  SUPPLIER: 'supplier offer',
  PARTNERSHIP: 'investor / partnership enquiry',
};
