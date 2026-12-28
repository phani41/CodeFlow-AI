import { Router } from 'express';
import { getAuthContext } from '../middleware/clerkAuth.js';
import { createExecutionRateLimiter } from '../middleware/rateLimiters.js';
import {
  createWorkspaceFileSchema,
  createWorkspaceProjectSchema,
  executeWorkspaceSchema,
  installDependencySchema,
  stopWorkspaceSchema,
  updateWorkspaceFileSchema,
  updateWorkspaceProjectSchema,
  uploadWorkspaceFilesSchema,
} from '../schemas/workspaceProjects.schema.js';
import {
  cancelWorkspaceExecution,
  createWorkspaceFile,
  createWorkspaceProject,
  deleteWorkspaceFile,
  deleteWorkspaceProject,
  executeWorkspaceProject,
  getRuntimeRegistryStatus,
  getWorkspaceProjectDetail,
  installProjectDependency,
  listWorkspaceProjects,
  removeProjectDependency,
  updateWorkspaceFile,
  updateWorkspaceProject,
  uploadWorkspaceFiles,
} from '../services/workspaceProjects.service.js';
import { getRouteParam, parseUuidParam, wrapRoute } from '../utils/http.js';

export function createWorkspaceProjectsRouter(): Router {
  const router = Router();
  const executionLimiter = createExecutionRateLimiter();

  router.get(
    '/runtimes',
    wrapRoute(async (_req, res) => {
      const registry = await getRuntimeRegistryStatus();
      return res.json(registry);
    })
  );

  router.get(
    '/workspaces',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const items = await listWorkspaceProjects(profileId);
      return res.json({ items });
    })
  );

  router.post(
    '/workspaces',
    wrapRoute(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = createWorkspaceProjectSchema.parse(req.body);
      const created = await createWorkspaceProject(profileId, clerkUserId, body);
      return res.status(201).json(created);
    })
  );

  router.get(
    '/workspaces/:id',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const detail = await getWorkspaceProjectDetail(profileId, parseUuidParam(req));
      return res.json(detail);
    })
  );

  router.patch(
    '/workspaces/:id',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const body = updateWorkspaceProjectSchema.parse(req.body);
      const updated = await updateWorkspaceProject(profileId, parseUuidParam(req), body);
      return res.json(updated);
    })
  );

  router.delete(
    '/workspaces/:id',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      await deleteWorkspaceProject(profileId, parseUuidParam(req));
      return res.status(204).send();
    })
  );

  router.post(
    '/workspaces/:id/files',
    wrapRoute(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = createWorkspaceFileSchema.parse(req.body);
      const created = await createWorkspaceFile(profileId, clerkUserId, parseUuidParam(req), body);
      return res.status(201).json(created);
    })
  );

  router.post(
    '/workspaces/:id/files/upload',
    wrapRoute(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = uploadWorkspaceFilesSchema.parse(req.body);
      const uploaded = await uploadWorkspaceFiles(
        profileId,
        clerkUserId,
        parseUuidParam(req),
        body.files
      );
      return res.status(201).json({ items: uploaded });
    })
  );

  router.patch(
    '/workspaces/:id/files/:fileId',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const projectId = parseUuidParam(req, 'id');
      const fileId = parseUuidParam(req, 'fileId');
      const body = updateWorkspaceFileSchema.parse(req.body);
      const updated = await updateWorkspaceFile(profileId, projectId, fileId, body);
      return res.json(updated);
    })
  );

  router.delete(
    '/workspaces/:id/files/:fileId',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const projectId = parseUuidParam(req, 'id');
      const fileId = parseUuidParam(req, 'fileId');
      await deleteWorkspaceFile(profileId, projectId, fileId);
      return res.status(204).send();
    })
  );

  router.post(
    '/workspaces/:id/dependencies',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const body = installDependencySchema.parse(req.body);
      const result = await installProjectDependency(profileId, parseUuidParam(req), body);
      return res.json(result);
    })
  );

  router.delete(
    '/workspaces/:id/dependencies/:name',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const packageName = decodeURIComponent(getRouteParam(req, 'name'));
      const project = await removeProjectDependency(profileId, parseUuidParam(req), packageName);
      return res.json({ project });
    })
  );

  router.post(
    '/workspaces/:id/execute',
    executionLimiter,
    wrapRoute(async (req, res) => {
      const { profileId, clerkUserId } = getAuthContext(req);
      const body = executeWorkspaceSchema.parse(req.body);
      const result = await executeWorkspaceProject(profileId, clerkUserId, parseUuidParam(req), body);
      return res.json(result);
    })
  );

  router.post(
    '/workspaces/:id/stop',
    wrapRoute(async (req, res) => {
      const { profileId } = getAuthContext(req);
      const body = stopWorkspaceSchema.parse(req.body);
      const result = await cancelWorkspaceExecution(profileId, parseUuidParam(req), body.runId);
      return res.json(result);
    })
  );

  return router;
}
