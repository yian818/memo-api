const express = require('express');
const MemoController = require('../controllers/memoController');
const { validate, memoSchema } = require('../middlewares/validator');

const router = express.Router();

router.post(
  '/',
  validate('create', 'body'),
  MemoController.createMemo
);

router.get(
  '/',
  MemoController.getAllMemos
);

router.get(
  '/:id',
  validate('id', 'params'),
  MemoController.getMemoById
);

router.put(
  '/:id',
  validate('id', 'params'),
  validate('update', 'body'),
  MemoController.updateMemo
);

router.delete(
  '/:id',
  validate('id', 'params'),
  MemoController.deleteMemo
);

router.delete(
  '/batch',
  MemoController.batchDeleteMemos
);

module.exports = router;
