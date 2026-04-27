const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  NOT_IMPLEMENTED: 501,
  SERVICE_UNAVAILABLE: 503
};

const BUSINESS_CODE = {
  SUCCESS: 0,
  CREATED: 1,
  BAD_REQUEST: 1000,
  UNAUTHORIZED: 1001,
  FORBIDDEN: 1002,
  NOT_FOUND: 1003,
  VALIDATION_ERROR: 1004,
  DUPLICATE_ERROR: 1005,
  PERMISSION_DENIED: 1006,
  RATE_LIMIT_EXCEEDED: 1007,
  SERVER_ERROR: 5000,
  EXTERNAL_SERVICE_ERROR: 5001
};

class ApiResponse {
  static format(httpStatus, businessCode, message, data = null, errors = null, meta = null) {
    const response = {
      code: businessCode,
      httpStatus,
      message,
      success: businessCode < 1000,
      timestamp: new Date().toISOString(),
      requestId: null
    };

    if (data !== null && data !== undefined) {
      response.data = data;
    }

    if (errors !== null && errors !== undefined) {
      response.errors = errors;
    }

    if (meta !== null && meta !== undefined) {
      response.meta = meta;
    }

    return response;
  }

  static success(data = null, message = '操作成功', meta = null) {
    return this.format(
      HTTP_STATUS.OK,
      BUSINESS_CODE.SUCCESS,
      message,
      data,
      null,
      meta
    );
  }

  static created(data = null, message = '创建成功', meta = null) {
    return this.format(
      HTTP_STATUS.CREATED,
      BUSINESS_CODE.CREATED,
      message,
      data,
      null,
      meta
    );
  }

  static noContent(message = '删除成功') {
    return this.format(
      HTTP_STATUS.NO_CONTENT,
      BUSINESS_CODE.SUCCESS,
      message
    );
  }

  static badRequest(message = '请求参数错误', errors = null) {
    return this.format(
      HTTP_STATUS.BAD_REQUEST,
      BUSINESS_CODE.BAD_REQUEST,
      message,
      null,
      errors
    );
  }

  static unauthorized(message = '未授权访问，请先登录') {
    return this.format(
      HTTP_STATUS.UNAUTHORIZED,
      BUSINESS_CODE.UNAUTHORIZED,
      message
    );
  }

  static forbidden(message = '权限不足，无法执行此操作') {
    return this.format(
      HTTP_STATUS.FORBIDDEN,
      BUSINESS_CODE.FORBIDDEN,
      message
    );
  }

  static notFound(message = '资源不存在') {
    return this.format(
      HTTP_STATUS.NOT_FOUND,
      BUSINESS_CODE.NOT_FOUND,
      message
    );
  }

  static validationError(message = '参数验证失败', errors = null) {
    return this.format(
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      BUSINESS_CODE.VALIDATION_ERROR,
      message,
      null,
      errors
    );
  }

  static conflict(message = '资源冲突') {
    return this.format(
      HTTP_STATUS.CONFLICT,
      BUSINESS_CODE.DUPLICATE_ERROR,
      message
    );
  }

  static tooManyRequests(message = '请求过于频繁，请稍后再试') {
    return this.format(
      HTTP_STATUS.TOO_MANY_REQUESTS,
      BUSINESS_CODE.RATE_LIMIT_EXCEEDED,
      message
    );
  }

  static serverError(message = '服务器内部错误') {
    return this.format(
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      BUSINESS_CODE.SERVER_ERROR,
      message
    );
  }

  static paginated(list, pagination, message = '获取列表成功') {
    return this.format(
      HTTP_STATUS.OK,
      BUSINESS_CODE.SUCCESS,
      message,
      list,
      null,
      { pagination }
    );
  }

  static withList(list, message = '获取列表成功') {
    return this.format(
      HTTP_STATUS.OK,
      BUSINESS_CODE.SUCCESS,
      message,
      list,
      null,
      { total: list.length }
    );
  }
}

module.exports = {
  ApiResponse,
  HTTP_STATUS,
  BUSINESS_CODE
};
