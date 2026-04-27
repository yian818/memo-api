const Joi = require('joi');
const { ApiResponse, HTTP_STATUS } = require('../utils/response');

const MEMO_STATUS = {
  DRAFT: 'draft',
  PENDING: 'pending',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  ARCHIVED: 'archived'
};

const memoSchema = {
  create: Joi.object({
    title: Joi.string()
      .required()
      .trim()
      .min(1)
      .max(100)
      .messages({
        'string.base': '标题必须是字符串',
        'string.empty': '标题不能为空',
        'string.min': '标题至少1个字符',
        'string.max': '标题最多100个字符',
        'any.required': '标题是必填项'
      }),
    content: Joi.string()
      .allow('')
      .allow(null)
      .max(2000)
      .messages({
        'string.base': '内容必须是字符串',
        'string.max': '内容最多2000个字符'
      }),
    status: Joi.string()
      .valid(...Object.values(MEMO_STATUS))
      .default(MEMO_STATUS.DRAFT)
      .messages({
        'string.base': '状态必须是字符串',
        'any.only': `状态必须是以下值之一: ${Object.values(MEMO_STATUS).join(', ')}`
      })
  }),

  update: Joi.object({
    title: Joi.string()
      .trim()
      .min(1)
      .max(100)
      .messages({
        'string.base': '标题必须是字符串',
        'string.min': '标题至少1个字符',
        'string.max': '标题最多100个字符'
      }),
    content: Joi.string()
      .allow('')
      .allow(null)
      .max(2000)
      .messages({
        'string.base': '内容必须是字符串',
        'string.max': '内容最多2000个字符'
      }),
    status: Joi.string()
      .valid(...Object.values(MEMO_STATUS))
      .messages({
        'string.base': '状态必须是字符串',
        'any.only': `状态必须是以下值之一: ${Object.values(MEMO_STATUS).join(', ')}`
      })
  }).min(1).messages({
    'object.min': '至少需要提供一个更新字段'
  }),

  updateStatus: Joi.object({
    status: Joi.string()
      .required()
      .valid(...Object.values(MEMO_STATUS))
      .messages({
        'string.base': '状态必须是字符串',
        'any.required': '状态是必填项',
        'any.only': `状态必须是以下值之一: ${Object.values(MEMO_STATUS).join(', ')}`
      })
  }),

  id: Joi.object({
    id: Joi.string()
      .uuid()
      .required()
      .messages({
        'string.base': 'ID必须是字符串',
        'string.guid': 'ID格式不正确，请提供有效的UUID',
        'any.required': 'ID是必填项'
      })
  }),

  batchDelete: Joi.object({
    ids: Joi.array()
      .required()
      .items(Joi.string().uuid().messages({
        'string.base': 'ID必须是字符串',
        'string.guid': 'ID格式不正确，请提供有效的UUID'
      }))
      .min(1)
      .max(100)
      .messages({
        'array.base': 'ids必须是数组',
        'array.min': '至少需要提供一个ID',
        'array.max': '最多只能删除100条记录',
        'any.required': 'ids是必填项'
      })
  }),

  pagination: Joi.object({
    page: Joi.number()
      .integer()
      .min(1)
      .default(1)
      .messages({
        'number.base': 'page必须是数字',
        'number.integer': 'page必须是整数',
        'number.min': 'page最小值为1'
      }),
    pageSize: Joi.number()
      .integer()
      .min(1)
      .max(100)
      .default(10)
      .messages({
        'number.base': 'pageSize必须是数字',
        'number.integer': 'pageSize必须是整数',
        'number.min': 'pageSize最小值为1',
        'number.max': 'pageSize最大值为100'
      }),
    sortBy: Joi.string()
      .valid('createdAt', 'updatedAt', 'title', 'status')
      .default('createdAt')
      .messages({
        'string.base': 'sortBy必须是字符串',
        'any.only': 'sortBy仅支持: createdAt, updatedAt, title, status'
      }),
    sortOrder: Joi.string()
      .valid('asc', 'desc')
      .default('desc')
      .messages({
        'string.base': 'sortOrder必须是字符串',
        'any.only': 'sortOrder仅支持: asc, desc'
      }),
    status: Joi.string()
      .valid(...Object.values(MEMO_STATUS))
      .optional()
      .messages({
        'string.base': '状态必须是字符串',
        'any.only': `状态必须是以下值之一: ${Object.values(MEMO_STATUS).join(', ')}`
      }),
    keyword: Joi.string()
      .allow('')
      .max(100)
      .optional()
      .messages({
        'string.base': 'keyword必须是字符串',
        'string.max': 'keyword最多100个字符'
      })
  })
};

const validate = (schemaKey, type = 'body') => {
  return (req, res, next) => {
    let dataToValidate;
    let validationSchema;

    switch (type) {
      case 'params':
        dataToValidate = req.params;
        validationSchema = memoSchema.id;
        break;
      case 'query':
        dataToValidate = req.query;
        validationSchema = memoSchema.pagination;
        break;
      case 'body':
        dataToValidate = req.body;
        validationSchema = memoSchema[schemaKey];
        break;
      default:
        const requestId = req.requestId || 'unknown';
        const response = ApiResponse.badRequest('无效的验证类型');
        response.requestId = requestId;
        return res.status(HTTP_STATUS.BAD_REQUEST).json(response);
    }

    if (!validationSchema) {
      const requestId = req.requestId || 'unknown';
      const response = ApiResponse.badRequest(`未找到验证规则: ${schemaKey}`);
      response.requestId = requestId;
      return res.status(HTTP_STATUS.BAD_REQUEST).json(response);
    }

    if (type === 'query') {
      const { page, pageSize, ...otherQuery } = dataToValidate;
      dataToValidate = {
        ...otherQuery,
        page: page ? parseInt(page, 10) : undefined,
        pageSize: pageSize ? parseInt(pageSize, 10) : undefined
      };
    }

    const { error, value } = validationSchema.validate(dataToValidate, {
      abortEarly: false,
      convert: true,
      stripUnknown: false
    });

    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message,
        type: detail.type
      }));

      const requestId = req.requestId || 'unknown';
      const response = ApiResponse.validationError('参数验证失败', errors);
      response.requestId = requestId;
      return res.status(HTTP_STATUS.UNPROCESSABLE_ENTITY).json(response);
    }

    if (type === 'body') {
      req.validatedBody = value;
    } else if (type === 'query') {
      req.validatedQuery = value;
    } else if (type === 'params') {
      req.validatedParams = value;
    }

    next();
  };
};

const validateRequiredFields = (fields) => {
  return (req, res, next) => {
    const missingFields = [];
    const data = req.body;

    for (const field of fields) {
      const value = data[field];
      if (value === undefined || value === null || 
          (typeof value === 'string' && value.trim() === '')) {
        missingFields.push(field);
      }
    }

    if (missingFields.length > 0) {
      const requestId = req.requestId || 'unknown';
      const response = ApiResponse.badRequest(
        `缺少必填字段: ${missingFields.join(', ')}`
      );
      response.requestId = requestId;
      return res.status(HTTP_STATUS.BAD_REQUEST).json(response);
    }

    next();
  };
};

module.exports = {
  memoSchema,
  MEMO_STATUS,
  validate,
  validateRequiredFields
};
