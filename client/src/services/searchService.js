import { listAccessibleDocuments } from './documentService';
import { listEmployees } from './employeeService';
import { listProjectIssues } from './issueService';
import { listAccessibleMilestones } from './milestoneService';
import { listProjects } from './projectService';
import { listAccessibleRisks } from './riskService';
import { listProjectTasks } from './taskService';

export async function searchWorkspace(rawQuery) {
  const query = (rawQuery || '').trim();
  if (query.length < 2) {
    return {
      projects: [],
      tasks: [],
      issues: [],
      employees: [],
      milestones: [],
      risks: [],
      documents: [],
    };
  }

  const [
    projectsRes,
    employeesRes,
    milestonesRes,
    risksRes,
    documentsRes,
    accessibleProjectsRes,
  ] = await Promise.allSettled([
    listProjects({ search: query, limit: 4 }),
    listEmployees({ search: query, limit: 4 }),
    listAccessibleMilestones({ search: query, limit: 4 }),
    listAccessibleRisks({ search: query, limit: 4 }),
    listAccessibleDocuments({ search: query, limit: 4 }),
    listProjects({ limit: 4 }),
  ]);

  const projects =
    projectsRes.status === 'fulfilled' ? projectsRes.value?.projects || [] : [];
  const employees =
    employeesRes.status === 'fulfilled' ? employeesRes.value?.employees || [] : [];
  const milestones =
    milestonesRes.status === 'fulfilled' ? milestonesRes.value?.milestones || [] : [];
  const risks = risksRes.status === 'fulfilled' ? risksRes.value?.risks || [] : [];
  const documents =
    documentsRes.status === 'fulfilled' ? documentsRes.value?.documents || [] : [];

  const accessibleProjects =
    accessibleProjectsRes.status === 'fulfilled'
      ? accessibleProjectsRes.value?.projects || []
      : projects;

  const targetProjects = accessibleProjects.slice(0, 3);
  const [taskResults, issueResults] = await Promise.all([
    Promise.allSettled(
      targetProjects.map((proj) => listProjectTasks(proj.id, { search: query, limit: 3 }))
    ),
    Promise.allSettled(
      targetProjects.map((proj) => listProjectIssues(proj.id, { search: query, limit: 3 }))
    ),
  ]);

  const tasks = [];
  taskResults.forEach((res, idx) => {
    if (res.status === 'fulfilled') {
      const proj = targetProjects[idx];
      for (const task of res.value?.tasks || []) {
        tasks.push({
          ...task,
          projectName: task.project?.name || proj?.name || 'Project',
          projectId: task.project?.id || task.project?._id || proj?.id,
        });
      }
    }
  });

  const issues = [];
  issueResults.forEach((res, idx) => {
    if (res.status === 'fulfilled') {
      const proj = targetProjects[idx];
      for (const issue of res.value?.issues || []) {
        issues.push({
          ...issue,
          projectName: issue.project?.name || proj?.name || 'Project',
        });
      }
    }
  });

  return {
    projects: projects.slice(0, 4),
    tasks: tasks.slice(0, 4),
    issues: issues.slice(0, 4),
    employees: employees.slice(0, 4),
    milestones: milestones.slice(0, 4),
    risks: risks.slice(0, 4),
    documents: documents.slice(0, 4),
  };
}
