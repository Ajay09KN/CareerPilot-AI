import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { idParams } from '../utils/zodCommon.js';
import * as c from '../controllers/resourceController.js';

const r = Router();
r.use(requireAuth);
r.get('/', validate({ query: c.listQuery }), c.list);
r.get('/facets', c.facets);
r.get('/bookmarks', c.bookmarks);
r.post('/:id/bookmark', validate({ params: idParams, body: c.bookmarkSchema }), c.bookmark);
r.delete('/:id/bookmark', validate({ params: idParams }), c.unbookmark);
export default r;
