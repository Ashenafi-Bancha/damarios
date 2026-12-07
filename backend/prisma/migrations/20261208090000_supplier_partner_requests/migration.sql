-- Supplier portal and investor relations enquiries from the website.
ALTER TYPE "OrderType" ADD VALUE IF NOT EXISTS 'SUPPLIER';
ALTER TYPE "OrderType" ADD VALUE IF NOT EXISTS 'PARTNERSHIP';
