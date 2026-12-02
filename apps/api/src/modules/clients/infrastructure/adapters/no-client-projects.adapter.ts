import { Injectable } from '@nestjs/common';
import { ClientProjectsPort } from '../../domain/contracts/client-projects.port';

/** The stand-in until the projects module provides the real port: no client has projects yet. */
@Injectable()
export class NoClientProjectsAdapter extends ClientProjectsPort {
  projectNamesByClient(): Promise<Map<string, string[]>> {
    return Promise.resolve(new Map());
  }
}
