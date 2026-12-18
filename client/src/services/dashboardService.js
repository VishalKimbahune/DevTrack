import api from './api';

export async function getDashboardOverview() {
  const response = await api.get('/dashboard/overview');
  return response.data.data.overview;
}

export async function getDashboardProjects() {
  const response = await api.get('/dashboard/projects');
  return response.data.data;
}

export async function getDashboardTasks() {
  const response = await api.get('/dashboard/tasks');
  return response.data.data;
}

export async function getDashboardIssues() {
  const response = await api.get('/dashboard/issues');
  return response.data.data;
}

export async function getDashboardActivity() {
  const response = await api.get('/dashboard/activity');
  return response.data.data.activities;
}

export async function getManagerDashboard() {
  const response = await api.get('/dashboard/manager');
  return response.data.data;
}

export async function getEmployeeDashboard() {
  const response = await api.get('/dashboard/employee');
  return response.data.data;
}

export async function getAllDashboardData() {
  const [overview, projectsData, tasksData, issuesData, activities] = await Promise.all([
    getDashboardOverview(),
    getDashboardProjects(),
    getDashboardTasks(),
    getDashboardIssues(),
    getDashboardActivity(),
  ]);

  return {
    overview,
    projectsData,
    tasksData,
    issuesData,
    activities,
  };
}
