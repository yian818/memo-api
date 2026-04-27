const Joi = require('joi');
const ApiResponse = require('../utils/response');

const memoSchema = {
  create: Joi.object({
    title: Joi.string().required().min(1).max(100).messages({
      'string.base': '标题必须是字符串',
      'string.empty': '标题不能为空',
      'string.min': '标题至少1个字符',
      'string.max': '标题最多100个字符',
      'any.required': '标题是必填项'
    }),
    content: Joi.string().allow('').max(2000).messages({
      'string.base': '内容必须是字符串',
      'string.max': '内容最多2000个字符'
    })
  }),

  update: Joi.object({
    title: Joi.string().min(1).max(100).messages({
      'string.base': '标题必须是字符串',
      'string.min': '标题至少1个字符',
      'string.max': '标题最多100个字符'
    }),
    content: Joi.string().allow('').max(2000).messages({
      'string.base': '内容必须是字符串',
      'string.max': '内容最多2000个字符'
    })
  }).min(1).messages({
    'object.min': '至少需要提供一个更新字段'
  }),

  id: Joi.object({
    id: Joi.string().uuid().required().messages({
      'string.base': 'ID必须是字符串',
      'string.guid': 'ID格式不正确',
      'any.required': 'ID是必填项'
    })
  })
};

const validate = (schema, type) => {
  return (req, res, next) => {
    let dataToValidate;
    let validationSchema;

    switch (type) {
      case 'params':
        dataToValidate = req.params;
        validationSchema = schema.id;
        break;
      case 'body':
        dataToValidate = req.body;
        validationSchema = schema === 'create' ? memoSchema.create : memoSchema.update;
        break;
      default:
        return res.status(400).json(ApiResponse.badRequest('无效的验证类型'));
    }

    const { error } = validationSchema.validate(dataToValidate, {
      abortEarly: false,
      convert: true
    });

    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message
      }));

      return res.status(400).json(ApiResponse.badRequest('参数验证失败', errors));
    }

    next();
  };
};

module.exports = {
  memoSchema,
  validate
};
