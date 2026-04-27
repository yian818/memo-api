const { v4: uuidv4 } = require('uuid');
const { NotFoundError, BadRequestError } = require('../middlewares/errorHandler');
const { MEMO_STATUS } = require('../middlewares/validator');
const { 
  ReadWriteLock, 
  KeyedLock, 
  withReadLock, 
  withWriteLock,
  withKeyedLock
} = require('../utils/concurrency');
const { createError, ERROR_CODES } = require('../utils/errorMessages');

let memos = [];

const DEFAULT_STATUS = MEMO_STATUS.DRAFT;

const rwLock = new ReadWriteLock();
const keyedLocks = new KeyedLock();

const withMemosReadLock = (fn) => rwLock.withRead(fn);
const withMemosWriteLock = (fn) => rwLock.withWrite(fn);
const withMemoLock = (id, fn) => keyedLocks.withLock(`memo:${id}`, fn);

const validateStatus = (status) => {
  if (status && !Object.values(MEMO_STATUS).includes(status)) {
    throw createError(ERROR_CODES.VALIDATION.INVALID_VALUE, {
      detailsArgs: ['status', status, Object.values(MEMO_STATUS)]
    });
  }
  return true;
};

class MemoService {
  static validateStatus(status) {
    return validateStatus(status);
  }

  static async createMemo(title, content = '', status = DEFAULT_STATUS, userId = null) {
    validateStatus(status);

    const memo = {
      id: uuidv4(),
      title: title?.trim() || '',
      content: content || '',
      status: status || DEFAULT_STATUS,
      userId: userId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    return withMemosWriteLock(() => {
      memos.push(memo);
      return { ...memo };
    });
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

    return withMemosReadLock(() => {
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
        list: pagedMemos.map(m => ({ ...m })),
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
    });
  }

  static async getMemoById(id, userId = null) {
    return withMemosReadLock(() => {
      const memo = memos.find(m => m.id === id);

      if (!memo) {
        throw createError(ERROR_CODES.RESOURCE.NOT_FOUND, {
          detailsArgs: ['备忘录', id]
        });
      }

      if (userId && memo.userId && memo.userId !== userId) {
        throw createError(ERROR_CODES.RESOURCE.NOT_FOUND, {
          detailsArgs: ['备忘录', id]
        });
      }

      return { ...memo };
    });
  }

  static async updateMemo(id, updates, userId = null) {
    return withMemoLock(id, async () => {
      return withMemosWriteLock(() => {
        const memoIndex = memos.findIndex(m => m.id === id);

        if (memoIndex === -1) {
          throw createError(ERROR_CODES.RESOURCE.NOT_FOUND, {
            detailsArgs: ['备忘录', id]
          });
        }

        const currentMemo = memos[memoIndex];

        if (userId && currentMemo.userId && currentMemo.userId !== userId) {
          throw createError(ERROR_CODES.RESOURCE.NOT_FOUND, {
            detailsArgs: ['备忘录', id]
          });
        }

        if (updates.status !== undefined) {
          validateStatus(updates.status);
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
          return { ...currentMemo };
        }

        const updatedMemo = {
          ...currentMemo,
          ...validUpdates,
          updatedAt: new Date().toISOString()
        };

        memos[memoIndex] = updatedMemo;
        return { ...updatedMemo };
      });
    });
  }

  static async updateMemoStatus(id, status, userId = null) {
    validateStatus(status);
    return this.updateMemo(id, { status }, userId);
  }

  static async completeMemo(id, userId = null) {
    return this.updateMemoStatus(id, MEMO_STATUS.COMPLETED, userId);
  }

  static async archiveMemo(id, userId = null) {
    return this.updateMemoStatus(id, MEMO_STATUS.ARCHIVED, userId);
  }

  static async deleteMemo(id, userId = null) {
    return withMemoLock(id, async () => {
      return withMemosWriteLock(() => {
        const memoIndex = memos.findIndex(m => m.id === id);

        if (memoIndex === -1) {
          throw createError(ERROR_CODES.RESOURCE.NOT_FOUND, {
            detailsArgs: ['备忘录', id]
          });
        }

        const memo = memos[memoIndex];

        if (userId && memo.userId && memo.userId !== userId) {
          throw createError(ERROR_CODES.RESOURCE.NOT_FOUND, {
            detailsArgs: ['备忘录', id]
          });
        }

        const deletedMemo = { ...memos[memoIndex] };
        memos.splice(memoIndex, 1);

        return deletedMemo;
      });
    });
  }

  static async batchDeleteMemos(ids, userId = null) {
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      throw createError(ERROR_CODES.VALIDATION.MISSING_FIELD, {
        detailsArgs: ['ids']
      });
    }

    return withMemosWriteLock(() => {
      let deleteCount = 0;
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

      const result = {
        deletedCount,
        deletedIds: [...deletedIds],
        message: notFoundIds.length > 0 
          ? `成功删除 ${deleteCount} 条记录，${notFoundIds.length} 条记录不存在` 
          : `成功删除 ${deleteCount} 条记录`
      };

      if (notFoundIds.length > 0) {
        result.notFoundIds = [...notFoundIds];
      }

      return result;
    });
  }

  static async countMemosByStatus(userId = null) {
    return withMemosReadLock(() => {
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
        counts: { ...counts },
        total: targetMemos.length
      };
    });
  }

  static async bulkUpdateStatus(ids, status, userId = null) {
    validateStatus(status);

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      throw createError(ERROR_CODES.VALIDATION.MISSING_FIELD, {
        detailsArgs: ['ids']
      });
    }

    return withMemosWriteLock(() => {
      let updateCount = 0;
      const updatedIds = [];
      const notFoundIds = [];

      for (const id of ids) {
        const memoIndex = memos.findIndex(m => m.id === id);
        
        if (memoIndex !== -1) {
          const memo = memos[memoIndex];
          
          if (userId && memo.userId && memo.userId !== userId) {
            notFoundIds.push(id);
            continue;
          }

          memos[memoIndex] = {
            ...memo,
            status,
            updatedAt: new Date().toISOString()
          };
          
          updatedIds.push(id);
          updateCount++;
        } else {
          notFoundIds.push(id);
        }
      }

      const result = {
        updateCount,
        updatedIds: [...updatedIds],
        newStatus: status,
        message: notFoundIds.length > 0 
          ? `成功更新 ${updateCount} 条记录状态，${notFoundIds.length} 条记录不存在` 
          : `成功更新 ${updateCount} 条记录状态`
      };

      if (notFoundIds.length > 0) {
        result.notFoundIds = [...notFoundIds];
      }

      return result;
    });
  }
}

module.exports = {
  MemoService,
  MEMO_STATUS,
  withMemosReadLock,
  withMemosWriteLock,
  withMemoLock
};
