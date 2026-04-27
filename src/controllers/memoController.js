const MemoService = require('../services/memoService');
const ApiResponse = require('../utils/response');

class MemoController {
  static async createMemo(req, res, next) {
    try {
      const { title, content } = req.body;
      const memo = await MemoService.createMemo(title, content);
      
      res.status(201).json(ApiResponse.created(memo, '备忘录创建成功'));
    } catch (error) {
      next(error);
    }
  }

  static async getAllMemos(req, res, next) {
    try {
      const options = {
        page: req.query.page,
        pageSize: req.query.pageSize,
        sortBy: req.query.sortBy,
        sortOrder: req.query.sortOrder
      };

      const result = await MemoService.getAllMemos(options);
      
      res.status(200).json(ApiResponse.success(result, '获取备忘录列表成功'));
    } catch (error) {
      next(error);
    }
  }

  static async getMemoById(req, res, next) {
    try {
      const { id } = req.params;
      const memo = await MemoService.getMemoById(id);
      
      res.status(200).json(ApiResponse.success(memo, '获取备忘录成功'));
    } catch (error) {
      next(error);
    }
  }

  static async updateMemo(req, res, next) {
    try {
      const { id } = req.params;
      const { title, content } = req.body;
      
      const updates = {};
      if (title !== undefined) updates.title = title;
      if (content !== undefined) updates.content = content;

      const updatedMemo = await MemoService.updateMemo(id, updates);
      
      res.status(200).json(ApiResponse.success(updatedMemo, '备忘录更新成功'));
    } catch (error) {
      next(error);
    }
  }

  static async deleteMemo(req, res, next) {
    try {
      const { id } = req.params;
      const deletedMemo = await MemoService.deleteMemo(id);
      
      res.status(200).json(ApiResponse.success(deletedMemo, '备忘录删除成功'));
    } catch (error) {
      next(error);
    }
  }

  static async batchDeleteMemos(req, res, next) {
    try {
      const { ids } = req.body;
      
      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json(ApiResponse.badRequest('请提供要删除的备忘录ID列表'));
      }

      const result = await MemoService.batchDeleteMemos(ids);
      
      res.status(200).json(ApiResponse.success(result, '批量删除备忘录成功'));
    } catch (error) {
      next(error);
    }
  }
}

module.exports = MemoController;
