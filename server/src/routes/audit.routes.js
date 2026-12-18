const express = require('express');
const { z } = require('zod');
const validate = require('../middleware/validate');
const { authenticate, requireManager } = require('../middleware/auth.middleware');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { Activity, ACTIVITY_ENTITY_TYPES } = require('../models/Activity.model');

const listAuditSchema = {
  query: z.object({
    entityType: z.preprocess(
      (val) => (val === '' ? undefined : val),
      z.enum(ACTIVITY_ENTITY_TYPES).optional()
    ),
    action: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
      z.string().trim().max(80).optional()
    ),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
  }),
};

const router = express.Router();

router.use(authenticate, requireManager);

router.get(
  '/',
  validate(listAuditSchema),
  asyncHandler(async (req, res) => {
    const { entityType, action, page = 1, limit = 25 } = req.query;
    const filter = {};
    if (entityType) filter.entityType = entityType;
    if (action) filter.action = action;

    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      Activity.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('user', 'name email employeeId role')
        .populate('project', 'name status'),
      Activity.countDocuments(filter),
    ]);

    const totalPages = total === 0 ? 1 : Math.ceil(total / limit);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Audit logs retrieved successfully',
      data: { logs },
      meta: {
        pagination: {
          page,
          limit,
          total,
          totalPages,
        },
      },
    });
  })
);

module.exports = router;
