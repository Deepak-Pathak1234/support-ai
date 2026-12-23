function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = result.error.issues.map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`);
      return res.status(400).json({ error: 'Validation failed', details });
    }
    req.validatedBody = result.data;
    return next();
  };
}

module.exports = { validateBody };
