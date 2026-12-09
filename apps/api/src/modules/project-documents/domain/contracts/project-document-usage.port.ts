/** Whether something uses a document type (stage-list items linked to a document, files of a project). The modules that use it implement the port. */
export abstract class ProjectDocumentUsagePort {
  abstract isUsed(documentTypeId: string): Promise<boolean>;
}
