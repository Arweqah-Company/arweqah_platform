/** What the clients page needs to know about projects: how many each client has and their names. The projects module implements it. */
export abstract class ClientProjectsPort {
  abstract projectNamesByClient(clientIds: string[]): Promise<Map<string, string[]>>;
}
