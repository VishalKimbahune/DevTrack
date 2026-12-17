const express = require('express');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth.middleware');
const {
  createTaskSchema,
  listTasksSchema,
  taskIdParamSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
  assignTaskSchema,
} = require('../validators/task.validator');
const taskController = require('../controllers/task.controller');

const projectTaskRouter = express.Router({ mergeParams: true });
projectTaskRouter.use(authenticate);
projectTaskRouter.post('/', validate(createTaskSchema), taskController.createTask);
projectTaskRouter.get('/', validate(listTasksSchema), taskController.listProjectTasks);

const taskRouter = express.Router();
taskRouter.use(authenticate);
taskRouter.get('/:id', validate(taskIdParamSchema), taskController.getTaskById);
taskRouter.patch('/:id', validate(updateTaskSchema), taskController.updateTask);
taskRouter.delete('/:id', validate(taskIdParamSchema), taskController.deleteTask);
taskRouter.patch('/:id/status', validate(updateTaskStatusSchema), taskController.updateTaskStatus);
taskRouter.patch('/:id/assign', validate(assignTaskSchema), taskController.assignTask);

module.exports = {
  projectTaskRouter,
  taskRouter,
};
