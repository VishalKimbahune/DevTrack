const { z } = require('zod');

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const objectIdSchema = z.string().regex(OBJECT_ID_REGEX, 'Invalid identifier format');

const listNotificationsSchema = {
  query: z.object({
    unreadOnly: z.preprocess((val) => val === 'true' || val === true, z.boolean().optional().default(false)),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  }),
};

const notificationIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

module.exports = {
  listNotificationsSchema,
  notificationIdParamSchema,
};
