class ApiResponse {
  static success(data = null, message = '操作成功') {
    return {
      code: 200,
      message,
      data,
      timestamp: new Date().toISOString()
    };
  }

  static created(data = null, message = '创建成功') {
    return {
      code: 201,
      message,
      data,
      timestamp: new Date().toISOString()
    };
  }

  static badRequest(message = '参数错误', errors = null) {
    return {
      code: 400,
      message,
      errors,
      timestamp: new Date().toISOString()
    };
  }

  static notFound(message = '资源不存在') {
    return {
      code: 404,
      message,
      timestamp: new Date().toISOString()
    };
  }

  static serverError(message = '服务器内部错误') {
    return {
      code: 500,
      message,
      timestamp: new Date().toISOString()
    };
  }
}

module.exports = ApiResponse;
