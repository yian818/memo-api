const express = require('express');
const MemoController = require('../controllers/memoController');
const { validate, memoSchema } = require('../middlewares/validator');
const { 
  requirePermission, 
  requireAuth, 
  requireRole,
  checkOwnership,
  rateLimitMiddleware,
  PERMISSIONS,
  ROLES
} = require('../middlewares/auth');

const router = express.Router();

const getMemoOwnerId = async (req) => {
  const { MemoService } = require('../services/memoService');
  const { id } = req.params;
  try {
    const memo = await MemoService.getMemoById(id);
    return memo.userId;
  } catch (error) {
    return null;
  }
};

router.get(
  '/status-list',
  MemoController.getStatusList
);

router.get(
  '/statistics',
  requireAuth,
  MemoController.getStatistics
);

router.post(
  '/',
  requireAuth,
  requirePermission(PERMISSIONS.CREATE_MEMO),
  validate('create', 'body'),
  rateLimitMiddleware({ windowMs: 60000, max: 30 }),
  MemoController.createMemo
);

router.get(
  '/',
  requireAuth,
  requirePermission(PERMISSIONS.READ_MEMO),
  validate(null, 'query'),
  rateLimitMiddleware({ windowMs: 60000, max: 100 }),
  MemoController.getAllMemos
);

router.get(
  '/:id',
  requireAuth,
  requirePermission(PERMISSIONS.READ_MEMO),
  validate('id', 'params'),
  checkOwnership(getMemoOwnerId),
  MemoController.getMemoById
);

router.put(
  '/:id',
  requireAuth,
  requirePermission(PERMISSIONS.UPDATE_MEMO),
  validate('id', 'params'),
  validate('update', 'body'),
  checkOwnership(getMemoOwnerId),
  MemoController.updateMemo
);

router.patch(
  '/:id/status',
  requireAuth,
  requirePermission(PERMISSIONS.UPDATE_MEMO),
  validate('id', 'params'),
  validate('updateStatus', 'body'),
  checkOwnership(getMemoOwnerId),
  MemoController.updateMemoStatus
);

router.patch(
  '/:id/complete',
  requireAuth,
  requirePermission(PERMISSIONS.UPDATE_MEMO),
  validate('id', 'params'),
  checkOwnership(getMemoOwnerId),
  MemoController.completeMemo
);

router.patch(
  '/:id/archive',
  requireAuth,
  requirePermission(PERMISSIONS.UPDATE_MEMO),
  validate('id', 'params'),
  checkOwnership(getMemoOwnerId),
  MemoController.archiveMemo
);

router.delete(
  '/:id',
  requireAuth,
  requirePermission(PERMISSIONS.DELETE_MEMO),
  validate('id', 'params'),
  checkOwnership(getMemoOwnerId),
  rateLimitMiddleware({ windowMs: 60000, max: 50 }),
  MemoController.deleteMemo
);

router.delete(
  '/batch',
  requireAuth,
  requirePermission(PERMISSIONS.DELETE_MEMO),
  requireRole(ROLES.ADMIN),
  validate('batchDelete', 'body'),
  rateLimitMiddleware({ windowMs: 60000, max: 20 }),
  MemoController.batchDeleteMemos
);

module.exports = router;
