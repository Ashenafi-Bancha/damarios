import { Router } from 'express';
import { requireAuth, requireStaff } from '../../lib/auth';
import orders, { requests } from './orders';
import production from './production';
import inventory from './inventory';
import fashion from './fashion';
import people from './people';
import recruitment from './recruitment';
import finance from './finance';
import training from './training';
import system from './system';
import sales, { orderDetail } from './sales';
import manufacturing from './manufacturing';
import procurement from './procurement';
import quality from './quality';
import dispatch from './dispatch';
import assets from './assets';
import catalog from './catalog';
import reports from './reports';
import notifications from './notifications';
import demo from './demo';

const admin = Router();

// Every admin route needs a signed-in user; each section then checks its own module permission.
admin.use(requireAuth, requireStaff);
admin.use('/orders', orderDetail);
admin.use('/orders', orders);
admin.use('/quotations', sales);
admin.use('/manufacturing', manufacturing);
admin.use('/procurement', procurement);
admin.use('/quality', quality);
admin.use('/dispatch', dispatch);
admin.use('/assets', assets);
admin.use('/catalog', catalog);
admin.use('/reports', reports);
admin.use('/notifications', notifications);
admin.use('/demo', demo);
admin.use('/requests', requests);
admin.use('/production', production);
admin.use('/inventory', inventory);
admin.use('/fashion', fashion);
admin.use('/people', people);
admin.use('/recruitment', recruitment);
admin.use('/finance', finance);
admin.use('/training', training);
admin.use('/', system);

export default admin;
