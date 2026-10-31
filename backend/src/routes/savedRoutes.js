import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { idParams } from '../utils/zodCommon.js';
import * as c from '../controllers/savedController.js';

const r = Router();
r.use(requireAuth);
r.get('/', validate({ query: c.listQuery }), c.list);
r.post('/', validate({ body: c.createSchema }), c.create);
r.patch('/:id', validate({ params: idParams, body: c.noteSchema }), c.updateNote);
r.delete('/:id', validate({ params: idParams }), c.remove);
export default r;
