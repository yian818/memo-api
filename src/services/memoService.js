const { v4: uuidv4 } = require('uuid');
const { NotFoundError, BadRequestError } = require('../middlewares/errorHandler');
const { MEMO_STATUS } = require('../middlewares/validator');

let memos = [];

const DEFAULT_STATUS = MEMO_STATUS.DRAFT;

class MemoService {
  static validateStatus(status) {
    if (status && !Object.values(MEMO_STATUS).includes(status)) {
      throw new BadRequestError(
        `无效的状态值: ${status}。有效状态: ${Object.values(MEMO_STATUS).join(', ')}`
      );
    }
    return true;
  }

  static async createMemo(title, content = '', status = DEFAULT_STATUS, userId = null) {
    this.validateStatus(status);

    const memo = {
      id: uuidv4(),
      title: title?.trim() || '',
      content: content || '',
      status: status || DEFAULT_STATUS,
      userId: userId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    memos.push(memo);
    return memo;
  }

  static async getAllMemos(options = {}) {
    const { 
      page = 1, 
      pageSize = 10, 
      sortBy = 'createdAt', 
      sortOrder = 'desc',
      status = null,
      keyword = null,
      userId = null
    } = options;

    let filteredMemos = [...memos];

    if (userId) {
      filteredMemos = filteredMemos.filter(m => m.userId === userId);
    }

    if (status && Object.values(MEMO_STATUS).includes(status)) {
      filteredMemos = filteredMemos.filter(m => m.status === status);
    }

    if (keyword && keyword.trim()) {
      const searchTerm = keyword.toLowerCase();
      filteredMemos = filteredMemos.filter(m => 
        m.title.toLowerCase().includes(searchTerm) || 
        m.content.toLowerCase().includes(searchTerm)
      );
    }

    const validSortFields = ['createdAt', 'updatedAt', 'title', 'status'];
    const actualSortBy = validSortFields.includes(sortBy) ? sortBy : 'createdAt';
    const actualSortOrder = sortOrder === 'asc' ? 'asc' : 'desc';

    let sortedMemos = [...filteredMemos];
    sortedMemos.sort((a, b) => {
      const aValue = a[actualSortBy] || a.createdAt;
      const bValue = b[actualSortBy] || b.createdAt;

      if (actualSortOrder === 'asc') {
        return aValue > bValue ? 1 : -1;
      } else {
        return aValue < bValue ? 1 : -1;
      }
    });

    const total = sortedMemos.length;
    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + parseInt(pageSize);
    const pagedMemos = sortedMemos.slice(startIndex, endIndex);

    return {
      list: pagedMemos,
      pagination: {
        page: parseInt(page),
        pageSize: parseInt(pageSize),
        total,
        totalPages: Math.ceil(total / pageSize)
      },
      filters: {
        status,
        keyword: keyword || null
      }
    };
  }

  static async getMemoById(id, userId = null) {
    const memo = memos.find(m => m.id === id);

    if (!memo) {
      throw new NotFoundError(`备忘录不存在，ID: ${id}`);
    }

    if (userId && memo.userId && memo.userId !== userId) {
      throw new NotFoundError(`备忘录不存在，ID: ${id}`);
    }

    return memo;
  }

  static async updateMemo(id, updates, userId = null) {
    const memoIndex = memos.findIndex(m => m.id === id);

    if (memoIndex === -1) {
      throw new NotFoundError(`备忘录不存在，ID: ${id}`);
    }

    const currentMemo = memos[memoIndex];

    if (userId && currentMemo.userId && currentMemo.userId !== userId) {
      throw new NotFoundError(`备忘录不存在，ID: ${id}`);
    }

    if (updates.status !== undefined) {
      this.validateStatus(updates.status);
    }

    const allowedFields = ['title', 'content', 'status'];
    const validUpdates = {};

    for (const [key, value] of Object.entries(updates)) {
      if (allowedFields.includes(key) && value !== undefined) {
        if (key === 'title' && typeof value === 'string') {
          validUpdates[key] = value.trim();
        } else {
          validUpdates[key] = value;
        }
      }
    }

    if (Object.keys(validUpdates).length === 0) {
      return currentMemo;
    }

    const updatedMemo = {
      ...currentMemo,
      ...validUpdates,
      updatedAt: new Date().toISOString()
    };

    memos[memoIndex] = updatedMemo;
    return updatedMemo;
  }

  static async updateMemoStatus(id, status, userId = null) {
    this.validateStatus(status);
    return this.updateMemo(id, { status }, userId);
  }

  static async completeMemo(id, userId = null) {
    return this.updateMemoStatus(id, MEMO_STATUS.COMPLETED, userId);
  }

  static async archiveMemo(id, userId = null) {
    return this.updateMemoStatus(id, MEMO_STATUS.ARCHIVED, userId);
  }

  static async deleteMemo(id, userId = null) {
    const memoIndex = memos.findIndex(m => m.id === id);

    if (memoIndex === -1) {
      throw new NotFoundError(`备忘录不存在，ID: ${id}`);
    }

    const memo = memos[memoIndex];

    if (userId && memo.userId && memo.userId !== userId) {
      throw new NotFoundError(`备忘录不存在，ID: ${id}`);
    }

    const deletedMemo = memos[memoIndex];
    memos.splice(memoIndex, 1);

    return deletedMemo;
  }

  static async batchDeleteMemos(ids, userId = null) {
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      throw new BadRequestError('请提供要删除的备忘录ID列表');
    }

    const deleteCount = 0;
    const deletedIds = [];
    const notFoundIds = [];

    for (const id of ids) {
      const memoIndex = memos.findIndex(m => m.id === id);
      
      if (memoIndex !== -1) {
        const memo = memos[memoIndex];
        
        if (userId && memo.userId && memo.userId !== userId) {
          notFoundIds.push(id);
          continue;
        }

        deletedIds.push(id);
        memos.splice(memoIndex, 1);
        deleteCount++;
      } else {
        notFoundIds.push(id);
      }
    }

    return {
      deletedCount,
      deletedIds,
      notFoundIds: notFoundIds.length > 0 ? notFoundIds : undefined,
      message: notFoundIds.length > 0 
        ? `成功删除 ${deleteCount} 条记录，${notFoundIds.length} 条记录不存在` 
        : `成功删除 ${deleteCount} 条记录`
    };
  }

  static async countMemosByStatus(userId = null) {
    const counts = {};
    for (const status of Object.values(MEMO_STATUS)) {
      counts[status] = 0;
    }

    let targetMemos = memos;
    if (userId) {
      targetMemos = memos.filter(m => m.userId === userId);
    }

    for (const memo of targetMemos) {
      if (counts[memo.status] !== undefined) {
        counts[memo.status]++;
      }
    }

    return {
      counts,
      total: targetMemos.length
    };
  }
}

module.exports = {
  MemoService,
  MEMO_STATUS
};
