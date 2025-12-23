import express from 'express';
import { listNewTool, getNearbyTools,getToolById } from '../controllers/toolController.js';
import { protect } from '../middleware/authMiddleware.js';
import upload from '../services/uploadService.js';
import { getMyTools,updateTool } from '../controllers/toolController.js';


const router = express.Router();

router.put('/:id', protect, updateTool);
router.get('/my-tools', protect, getMyTools);

router.post('/', protect, upload.single('image'), listNewTool);

router.get('/nearby', protect, getNearbyTools);

router.get('/:id', getToolById);

export default router;
