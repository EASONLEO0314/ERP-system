import { bulkImportProjects } from "./bulk-project-import";

type BulkImportProjectsParams = Parameters<typeof bulkImportProjects>;

const replaceAll: BulkImportProjectsParams[1] = true;

void replaceAll;
