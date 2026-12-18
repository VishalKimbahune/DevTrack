import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Download,
  Eye,
  FileText,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import { formatProjectDate } from '../components/projects/projectMeta';
import useAuth from '../hooks/useAuth';
import { getApiErrorMessage } from '../services/authService';
import {
  deleteDocument,
  fetchDocumentBlob,
  listAccessibleDocuments,
  listProjectDocuments,
  uploadDocument,
} from '../services/documentService';
import { listProjectIssues } from '../services/issueService';
import { listProjects } from '../services/projectService';
import { listProjectTasks } from '../services/taskService';

const PREVIEWABLE_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
]);

function formatFileSize(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function DocumentsPage() {
  const { projectId } = useParams();
  const { user, isManager } = useAuth();

  const [projects, setProjects] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(projectId || '');
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  // Upload modal
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadForm, setUploadForm] = useState({
    project: projectId || '',
    name: '',
    category: 'requirements',
    description: '',
    relatedTask: '',
    relatedIssue: '',
  });
  const [uploadFile, setUploadFile] = useState(null);
  const [projectTasks, setProjectTasks] = useState([]);
  const [projectIssues, setProjectIssues] = useState([]);
  const [uploadError, setUploadError] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  // Preview modal
  const [previewDoc, setPreviewDoc] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewText, setPreviewText] = useState('');

  useEffect(() => {
    listProjects({ limit: 50 })
      .then((res) => {
        const list = res.projects || [];
        setProjects(list);
        if (list.length > 0) {
          setUploadForm((prev) => ({ ...prev, project: prev.project || list[0].id }));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isUploadOpen || !uploadForm.project) return;
    Promise.all([
      listProjectTasks(uploadForm.project, { limit: 100 }).catch(() => ({ tasks: [] })),
      listProjectIssues(uploadForm.project, { limit: 100 }).catch(() => ({ issues: [] })),
    ]).then(([tRes, iRes]) => {
      setProjectTasks(tRes.tasks || []);
      setProjectIssues(iRes.issues || []);
    });
  }, [isUploadOpen, uploadForm.project]);

  const loadDocuments = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const params = {
        category: category || undefined,
        search: search.trim() || undefined,
      };
      const result = projectId
        ? await listProjectDocuments(projectId, params)
        : await listAccessibleDocuments({
            ...params,
            project: selectedProjectId || undefined,
          });
      setDocuments(result.documents || []);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Failed to load documents.'));
    } finally {
      setIsLoading(false);
    }
  }, [projectId, selectedProjectId, category, search]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function handleUploadSubmit(event) {
    event.preventDefault();
    setUploadError('');
    if (!uploadForm.project) {
      setUploadError('Select a target project.');
      return;
    }
    if (uploadForm.name.trim().length < 2) {
      setUploadError('Document name must be at least 2 characters.');
      return;
    }
    if (!uploadFile) {
      setUploadError('Choose a file to upload.');
      return;
    }

    const formData = new FormData();
    formData.append('name', uploadForm.name.trim());
    formData.append('category', uploadForm.category);
    formData.append('description', uploadForm.description.trim());
    if (uploadForm.relatedTask) formData.append('relatedTask', uploadForm.relatedTask);
    if (uploadForm.relatedIssue) formData.append('relatedIssue', uploadForm.relatedIssue);
    formData.append('file', uploadFile);

    setIsUploading(true);
    try {
      await uploadDocument(uploadForm.project, formData);
      setIsUploadOpen(false);
      setUploadFile(null);
      setUploadForm((prev) => ({
        ...prev,
        name: '',
        description: '',
        relatedTask: '',
        relatedIssue: '',
      }));
      await loadDocuments();
    } catch (error) {
      setUploadError(getApiErrorMessage(error, 'Upload failed. Check file type and size.'));
    } finally {
      setIsUploading(false);
    }
  }

  async function handleDownload(doc) {
    setErrorMessage('');
    try {
      const blob = await fetchDocumentBlob(doc.id, false);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = doc.originalFilename || doc.name;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to download document.'));
    }
  }

  async function handlePreview(doc) {
    setErrorMessage('');
    try {
      const blob = await fetchDocumentBlob(doc.id, true);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (doc.mimeType.startsWith('text/') || doc.mimeType === 'application/json') {
        const text = await blob.text();
        setPreviewText(text);
        setPreviewUrl('');
      } else {
        setPreviewText('');
        setPreviewUrl(URL.createObjectURL(blob));
      }
      setPreviewDoc(doc);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to preview document.'));
    }
  }

  async function handleDelete(docId) {
    setErrorMessage('');
    try {
      await deleteDocument(docId);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, 'Unable to delete document.'));
    }
  }

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">Project Documents</h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Secure, access-controlled repository for specs, designs, contracts, and task attachments.
            </p>
          </div>

          <button
            type="button"
            disabled={projects.length === 0}
            onClick={() => setIsUploadOpen(true)}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60 self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Upload Document</span>
          </button>
        </div>

        {/* Filters */}
        <div className="bg-surface border border-border rounded-lg p-3.5 shadow-card flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="h-4 w-4 text-ink-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search documents"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title or filename..."
              className="w-full rounded-md border border-border bg-canvas pl-9 pr-3 py-2 text-sm text-ink focus:bg-surface focus:border-primary focus:outline-none"
            />
          </div>

          {!projectId && (
            <select
              aria-label="Filter documents by project"
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink"
            >
              <option value="">All projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Filter documents by category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink"
          >
            <option value="">All categories</option>
            <option value="requirements">Requirements</option>
            <option value="design">Design</option>
            <option value="technical">Technical</option>
            <option value="report">Report</option>
            <option value="contract">Contract</option>
            <option value="other">Other</option>
          </select>
        </div>

        {isLoading ? (
          <div className="bg-surface border border-border rounded-lg p-12 flex items-center justify-center shadow-card">
            <Loader2 className="h-4 w-4 animate-spin text-primary mr-2" aria-hidden="true" />
            <span className="text-sm text-ink-secondary">Loading documents...</span>
          </div>
        ) : errorMessage ? (
          <div
            role="alert"
            className="bg-surface border border-red-200 rounded-lg p-6 flex items-center justify-between gap-4 text-sm text-red-700"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={loadDocuments}
              className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-ink"
            >
              Retry
            </button>
          </div>
        ) : documents.length === 0 ? (
          <div className="bg-surface border border-border rounded-lg p-10 text-center shadow-card">
            <FileText className="h-6 w-6 text-ink-secondary mx-auto" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-ink">No documents uploaded</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Upload project specs, designs, or task attachments to share securely with members.
            </p>
          </div>
        ) : (
          <div className="bg-surface border border-border rounded-lg shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border bg-canvas/70 text-xs font-medium uppercase tracking-wider text-ink-secondary">
                    <th className="px-4 py-3">Document</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Project / Links</th>
                    <th className="px-4 py-3">Size</th>
                    <th className="px-4 py-3">Uploaded By</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-sm">
                  {documents.map((doc) => {
                    const uploaderId = doc.uploadedBy?.id || doc.uploadedBy?._id;
                    const canDelete = isManager || (user?.id && user.id === uploaderId);
                    const canPreview = PREVIEWABLE_MIMES.has(doc.mimeType);

                    return (
                      <tr key={doc.id} className="hover:bg-canvas/50">
                        <td className="px-4 py-3">
                          <span className="font-medium text-ink block">{doc.name}</span>
                          <span className="text-xs text-ink-secondary">{doc.originalFilename}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded bg-sidebar border border-border px-2 py-0.5 text-xs capitalize text-ink">
                            {doc.category}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-secondary">
                          <span className="font-medium text-ink block">
                            {doc.project?.name || 'Project'}
                          </span>
                          {doc.relatedTask?.title && <span>Task: {doc.relatedTask.title}</span>}
                          {doc.relatedIssue?.title && <span>Issue: {doc.relatedIssue.title}</span>}
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-secondary whitespace-nowrap">
                          {formatFileSize(doc.size)}
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-secondary">
                          <span className="text-ink block">{doc.uploadedBy?.name || 'Member'}</span>
                          <span>{formatProjectDate(doc.createdAt)}</span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {canPreview && (
                              <button
                                type="button"
                                aria-label={`Preview ${doc.name}`}
                                onClick={() => handlePreview(doc)}
                                className="rounded p-1 text-ink-secondary hover:text-primary"
                              >
                                <Eye className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`Download ${doc.name}`}
                              onClick={() => handleDownload(doc)}
                              className="rounded p-1 text-ink-secondary hover:text-primary"
                            >
                              <Download className="h-4 w-4" aria-hidden="true" />
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                aria-label={`Delete ${doc.name}`}
                                onClick={() => handleDelete(doc.id)}
                                className="rounded p-1 text-ink-secondary hover:text-red-600"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Upload Modal */}
      {isUploadOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink/30 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="upload-doc-title"
        >
          <div className="w-full max-w-lg bg-surface border border-border rounded-lg shadow-card max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h2 id="upload-doc-title" className="text-base font-semibold text-ink">
                Upload Project Document
              </h2>
              <button
                type="button"
                onClick={() => setIsUploadOpen(false)}
                aria-label="Close upload modal"
                className="text-ink-secondary hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} noValidate className="p-6 space-y-4">
              {uploadError && (
                <div
                  role="alert"
                  className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                >
                  {uploadError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="doc-project" className="block text-sm font-medium text-ink mb-1">
                    Project
                  </label>
                  <select
                    id="doc-project"
                    value={uploadForm.project}
                    onChange={(e) =>
                      setUploadForm({
                        ...uploadForm,
                        project: e.target.value,
                        relatedTask: '',
                        relatedIssue: '',
                      })
                    }
                    className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
                  >
                    <option value="">Select project...</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="doc-category" className="block text-sm font-medium text-ink mb-1">
                    Category
                  </label>
                  <select
                    id="doc-category"
                    value={uploadForm.category}
                    onChange={(e) => setUploadForm({ ...uploadForm, category: e.target.value })}
                    className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
                  >
                    <option value="requirements">Requirements</option>
                    <option value="design">Design</option>
                    <option value="technical">Technical</option>
                    <option value="report">Report</option>
                    <option value="contract">Contract</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="doc-name" className="block text-sm font-medium text-ink mb-1">
                  Document title
                </label>
                <input
                  id="doc-name"
                  type="text"
                  value={uploadForm.name}
                  onChange={(e) => setUploadForm({ ...uploadForm, name: e.target.value })}
                  placeholder="e.g. Phase 2 Architecture Specification"
                  className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
                />
              </div>

              <div>
                <label htmlFor="doc-file" className="block text-sm font-medium text-ink mb-1">
                  Select file (PDF, Office, Text/JSON/CSV, PNG/JPG/WEBP, ZIP)
                </label>
                <input
                  id="doc-file"
                  type="file"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  className="w-full text-sm text-ink"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="doc-task" className="block text-sm font-medium text-ink mb-1">
                    Related task (optional)
                  </label>
                  <select
                    id="doc-task"
                    value={uploadForm.relatedTask}
                    onChange={(e) => setUploadForm({ ...uploadForm, relatedTask: e.target.value })}
                    className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
                  >
                    <option value="">None</option>
                    {projectTasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="doc-issue" className="block text-sm font-medium text-ink mb-1">
                    Related issue (optional)
                  </label>
                  <select
                    id="doc-issue"
                    value={uploadForm.relatedIssue}
                    onChange={(e) => setUploadForm({ ...uploadForm, relatedIssue: e.target.value })}
                    className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
                  >
                    <option value="">None</option>
                    {projectIssues.map((iss) => (
                      <option key={iss.id} value={iss.id}>
                        {iss.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="doc-desc" className="block text-sm font-medium text-ink mb-1">
                  Notes
                </label>
                <textarea
                  id="doc-desc"
                  rows={2}
                  value={uploadForm.description}
                  onChange={(e) => setUploadForm({ ...uploadForm, description: e.target.value })}
                  className="w-full rounded-md border border-border px-3 py-2 text-sm text-ink"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsUploadOpen(false)}
                  className="rounded-md border border-border px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUploading}
                  className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isUploading ? 'Uploading...' : 'Upload file'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 bg-ink/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-3xl bg-surface border border-border rounded-lg shadow-card overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-border">
              <span className="font-semibold text-sm text-ink">{previewDoc.name}</span>
              <button
                type="button"
                onClick={() => {
                  setPreviewDoc(null);
                  setPreviewText('');
                  if (previewUrl) URL.revokeObjectURL(previewUrl);
                  setPreviewUrl('');
                }}
                className="text-ink-secondary hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="p-4 max-h-[75vh] overflow-auto bg-canvas">
              {previewText ? (
                <pre className="text-xs text-ink whitespace-pre-wrap">{previewText}</pre>
              ) : previewDoc.mimeType === 'application/pdf' ? (
                <iframe
                  title={previewDoc.name}
                  src={previewUrl}
                  className="w-full h-[65vh] border border-border rounded"
                />
              ) : (
                <img
                  src={previewUrl}
                  alt={previewDoc.name}
                  className="max-h-[65vh] mx-auto rounded border border-border"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
