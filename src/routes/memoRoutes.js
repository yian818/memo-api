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
const {
  checkIdempotency,
  preventDuplicateSubmission,
  requestDeduplicator
} = require('../middlewares/idempotency');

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

const writeRateLimit = rateLimitMiddleware({ windowMs: 60000, max: 30 });
const readRateLimit = rateLimitMiddleware({ windowMs: 60000, max: 100 });
const deleteRateLimit = rateLimitMiddleware({ windowMs: 60000, max: 50 });

router.get(
  '/status-list',
  MemoController.getStatusList
);

router.get(
  '/statistics',
  requireAuth,
  readRateLimit,
  MemoController.getStatistics
);

router.post(
  '/',
  requireAuth,
  requirePermission(PERMISSIONS.CREATE_MEMO),
  validate('create', 'body'),
  preventDuplicateSubmission(5000),
  checkIdempotency({ requireKey: false, useFingerprint: true }),
  writeRateLimit,
  MemoController.createMemo
);

router.get(
  '/',
  requireAuth,
  requirePermission(PERMISSIONS.READ_MEMO),
  validate(null, 'query'),
  readRateLimit,
  MemoController.getAllMemos
);

router.get(
  '/:id',
  requireAuth,
  requirePermission(PERMISSIONS.READ_MEMO),
  validate('id', 'params'),
  checkOwnership(getMemoOwnerId),
  readRateLimit,
  MemoController.getMemoById
);

router.put(
  '/:id',
  requireAuth,
  requirePermission(PERMISSIONS.UPDATE_MEMO),
  validate('id', 'params'),
  validate('update', 'body'),
  checkOwnership(getMemoOwnerId),
  requestDeduplicator({
    enabledMethods: ['PUT', 'PATCH', 'POST'],
    windowMs: 3000
  }),
  writeRateLimit,
  MemoController.updateMemo
);

router.patch(
  '/:id/status',
  requireAuth,
  requirePermission(PERMISSIONS.UPDATE_MEMO),
  validate('id', 'params'),
  validate('updateStatus', 'body'),
  checkOwnership(getMemoOwnerId),
  requestDeduplicator({
    enabledMethods: ['PUT', 'PATCH', 'POST'],
    windowMs: 2000
  }),
  writeRateLimit,
  MemoController.updateMemoStatus
);

router.patch(
  '/:id/complete',
  requireAuth,
  requirePermission(PERMISSIONS.UPDATE_MEMO),
  validate('id', 'params'),
  checkOwnership(getMemoOwnerId),
  requestDeduplicator({
    enabledMethods: ['PUT', 'PATCH', 'POST'],
    windowMs: 2000
  }),
  writeRateLimit,
  MemoController.completeMemo
);

router.patch(
  '/:id/archive',
  requireAuth,
  requirePermission(PERMISSIONS.UPDATE_MEMO),
  validate('id', 'params'),
  checkOwnership(getMemoOwnerId),
  requestDeduplicator({
    enabledMethods: ['PUT', 'PATCH', 'POST'],
    windowMs: 2000
  }),
  writeRateLimit,
  MemoController.archiveMemo
);

router.delete(
  '/:id',
  requireAuth,
  requirePermission(PERMISSIONS.DELETE_MEMO),
  validate('id', 'params'),
  checkOwnership(getMemoOwnerId),
  requestDeduplicator({
    enabledMethods: ['DELETE'],
    windowMs: 2000
  }),
  deleteRateLimit,
  MemoController.deleteMemo
);

router.delete(
  '/batch',
  requireAuth,
  requirePermission(PERMISSIONS.DELETE_MEMO),
  requireRole(ROLES.ADMIN),
  validate('batchDelete', 'body'),
  requestDeduplicator({
    enabledMethods: ['DELETE'],
    windowMs: 5000
  }),
  rateLimitMiddleware({ windowMs: 60000, max: 20 }),
  MemoController.batchDeleteMemos
);

module.exports = router;
