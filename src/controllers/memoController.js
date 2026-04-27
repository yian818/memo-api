const { MemoService } = require('../services/memoService');
const { ApiResponse, HTTP_STATUS } = require('../utils/response');
const { handleAsync } = require('../middlewares/errorHandler');
const { MEMO_STATUS } = require('../middlewares/validator');

class MemoController {
  static createMemo = handleAsync(async (req, res) => {
    const requestId = req.requestId || 'unknown';
    const userId = req.user?.id;
    
    const { title, content, status } = req.validatedBody || req.body;
    
    const memo = await MemoService.createMemo(
      title, 
      content, 
      status, 
      userId
    );
    
    const response = ApiResponse.created(memo, '备忘录创建成功');
    response.requestId = requestId;
    
    res.status(HTTP_STATUS.CREATED).json(response);
  });

  static getAllMemos = handleAsync(async (req, res) => {
    const requestId = req.requestId || 'unknown';
    const userId = req.user?.id;
    
    const options = {
      ...(req.validatedQuery || {}),
      ...req.query,
      userId
    };

    const result = await MemoService.getAllMemos(options);
    
    const response = ApiResponse.paginated(
      result.list, 
      result.pagination, 
      '获取备忘录列表成功'
    );
    response.requestId = requestId;
    
    res.status(HTTP_STATUS.OK).json(response);
  });

  static getMemoById = handleAsync(async (req, res) => {
    const requestId = req.requestId || 'unknown';
    const userId = req.user?.id;
    const { id } = req.validatedParams || req.params;
    
    const memo = await MemoService.getMemoById(id, userId);
    
    const response = ApiResponse.success(memo, '获取备忘录成功');
    response.requestId = requestId;
    
    res.status(HTTP_STATUS.OK).json(response);
  });

  static updateMemo = handleAsync(async (req, res) => {
    const requestId = req.requestId || 'unknown';
    const userId = req.user?.id;
    const { id } = req.validatedParams || req.params;
    const body = req.validatedBody || req.body;
    
    const updates = {};
    if (body.title !== undefined) updates.title = body.title;
    if (body.content !== undefined) updates.content = body.content;
    if (body.status !== undefined) updates.status = body.status;

    const updatedMemo = await MemoService.updateMemo(id, updates, userId);
    
    const response = ApiResponse.success(updatedMemo, '备忘录更新成功');
    response.requestId = requestId;
    
    res.status(HTTP_STATUS.OK).json(response);
  });

  static updateMemoStatus = handleAsync(async (req, res) => {
    const requestId = req.requestId || 'unknown';
    const userId = req.user?.id;
    const { id } = req.validatedParams || req.params;
    const { status } = req.validatedBody || req.body;
    
    const updatedMemo = await MemoService.updateMemoStatus(id, status, userId);
    
    const response = ApiResponse.success(updatedMemo, '备忘录状态更新成功');
    response.requestId = requestId;
    
    res.status(HTTP_STATUS.OK).json(response);
  });

  static completeMemo = handleAsync(async (req, res) => {
    const requestId = req.requestId || 'unknown';
    const userId = req.user?.id;
    const { id } = req.validatedParams || req.params;
    
    const updatedMemo = await MemoService.completeMemo(id, userId);
    
    const response = ApiResponse.success(updatedMemo, '备忘录已标记为完成');
    response.requestId = requestId;
    
    res.status(HTTP_STATUS.OK).json(response);
  });

  static archiveMemo = handleAsync(async (req, res) => {
    const requestId = req.requestId || 'unknown';
    const userId = req.user?.id;
    const { id } = req.validatedParams || req.params;
    
    const updatedMemo = await MemoService.archiveMemo(id, userId);
    
    const response = ApiResponse.success(updatedMemo, '备忘录已归档');
    response.requestId = requestId;
    
    res.status(HTTP_STATUS.OK).json(response);
  });

  static deleteMemo = handleAsync(async (req, res) => {
    const requestId = req.requestId || 'unknown';
    const userId = req.user?.id;
    const { id } = req.validatedParams || req.params;
    
    const deletedMemo = await MemoService.deleteMemo(id, userId);
    
    const response = ApiResponse.success(deletedMemo, '备忘录删除成功');
    response.requestId = requestId;
    
    res.status(HTTP_STATUS.OK).json(response);
  });

  static batchDeleteMemos = handleAsync(async (req, res) => {
    const requestId = req.requestId || 'unknown';
    const userId = req.user?.id;
    const { ids } = req.validatedBody || req.body;
    
    const result = await MemoService.batchDeleteMemos(ids, userId);
    
    const response = ApiResponse.success(result, result.message || '批量删除备忘录成功');
    response.requestId = requestId;
    
    res.status(HTTP_STATUS.OK).json(response);
  });

  static getStatistics = handleAsync(async (req, res) => {
    const requestId = req.requestId || 'unknown';
    const userId = req.user?.id;
    
    const stats = await MemoService.countMemosByStatus(userId);
    
    const response = ApiResponse.success(stats, '获取统计数据成功');
    response.requestId = requestId;
    
    res.status(HTTP_STATUS.OK).json(response);
  });

  static getStatusList = handleAsync(async (req, res) => {
    const requestId = req.requestId || 'unknown';
    
    const statusList = Object.entries(MEMO_STATUS).map(([key, value]) => ({
      key,
      value,
      label: {
        [MEMO_STATUS.DRAFT]: '草稿',
        [MEMO_STATUS.PENDING]: '待处理',
        [MEMO_STATUS.IN_PROGRESS]: '进行中',
        [MEMO_STATUS.COMPLETED]: '已完成',
        [MEMO_STATUS.ARCHIVED]: '已归档'
      }[value] || value
    }));
    
    const response = ApiResponse.success(statusList, '获取状态列表成功');
    response.requestId = requestId;
    
    res.status(HTTP_STATUS.OK).json(response);
  });
}

module.exports = MemoController;
