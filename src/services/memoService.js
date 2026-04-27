const { v4: uuidv4 } = require('uuid');
const { NotFoundError } = require('../middlewares/errorHandler');

let memos = [];

class MemoService {
  static async createMemo(title, content = '') {
    const memo = {
      id: uuidv4(),
      title,
      content,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    memos.push(memo);
    return memo;
  }

  static async getAllMemos(options = {}) {
    const { page = 1, pageSize = 10, sortBy = 'createdAt', sortOrder = 'desc' } = options;

    let sortedMemos = [...memos];

    sortedMemos.sort((a, b) => {
      const aValue = a[sortBy] || a.createdAt;
      const bValue = b[sortBy] || b.createdAt;

      if (sortOrder === 'asc') {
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
      }
    };
  }

  static async getMemoById(id) {
    const memo = memos.find(m => m.id === id);

    if (!memo) {
      throw new NotFoundError(`备忘录不存在，ID: ${id}`);
    }

    return memo;
  }

  static async updateMemo(id, updates) {
    const memoIndex = memos.findIndex(m => m.id === id);

    if (memoIndex === -1) {
      throw new NotFoundError(`备忘录不存在，ID: ${id}`);
    }

    const updatedMemo = {
      ...memos[memoIndex],
      ...updates,
      updatedAt: new Date().toISOString()
    };

    memos[memoIndex] = updatedMemo;
    return updatedMemo;
  }

  static async deleteMemo(id) {
    const memoIndex = memos.findIndex(m => m.id === id);

    if (memoIndex === -1) {
      throw new NotFoundError(`备忘录不存在，ID: ${id}`);
    }

    const deletedMemo = memos[memoIndex];
    memos.splice(memoIndex, 1);

    return deletedMemo;
  }

  static async batchDeleteMemos(ids) {
    const deleteCount = 0;
    const deletedIds = [];

    for (const id of ids) {
      const memoIndex = memos.findIndex(m => m.id === id);
      if (memoIndex !== -1) {
        deletedIds.push(id);
        memos.splice(memoIndex, 1);
        deleteCount++;
      }
    }

    return {
      deletedCount,
      deletedIds
    };
  }
}

module.exports = MemoService;
