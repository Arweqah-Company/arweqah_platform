/** What the stage lists need to know about document types: the names by code (to show a link and to refuse an unknown one). The project documents module serves it. */
export abstract class StageListDocumentsPort {
  abstract namesByCode(codes: string[]): Promise<Map<string, string>>;
}
